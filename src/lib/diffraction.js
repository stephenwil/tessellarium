import * as THREE from 'three';

/**
 * Compute and draw a live 2D Electron / X-Ray Diffraction (reciprocal-space)
 * pattern projected along the current Three.js camera view axis!
 *
 * I(qx, qy) = | sum_j f_j * exp(-i * (qx * u_j + qy * v_j)) |^2
 * Because I(-q) = I(q) (Friedel's law), we compute only the upper half-plane.
 */
export function renderDiffraction(canvas, pieces, camera, { maxPoints = 220 } = {}) {
  if (!canvas || !camera) return '';
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#080c24';
  ctx.fillRect(0, 0, W, H);

  const visible = pieces.filter((p) => p.on && p.m);
  if (visible.length < 2) {
    ctx.fillStyle = '#9aa7d6';
    ctx.font = '12px "Familjen Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Select a lattice or tiling', W / 2, H / 2);
    return 'No discrete sites';
  }

  // Extract camera right & up axes in world space
  camera.updateMatrixWorld();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize();

  // Sample up to maxPoints sites closest to origin so frame time stays < 4ms
  const pts = visible
    .map((p) => {
      const v = p.m.position;
      return {
        u: v.x * right.x + v.y * right.y + v.z * right.z,
        v: v.x * up.x + v.y * up.y + v.z * up.z,
        d2: v.lengthSq(),
        f: p.r ? Math.max(0.4, p.r * 2.5) : 1.0,
      };
    })
    .sort((a, b) => a.d2 - b.d2)
    .slice(0, maxPoints);

  // Estimate characteristic nearest-neighbor spacing to auto-scale reciprocal window qMax!
  let sumMin = 0;
  let countMin = 0;
  const sampleN = Math.min(pts.length, 40);
  for (let i = 0; i < sampleN; i++) {
    let best = Infinity;
    for (let j = 0; j < pts.length; j++) {
      if (i === j) continue;
      const d = Math.hypot(pts[i].u - pts[j].u, pts[i].v - pts[j].v);
      if (d > 0.08 && d < best) best = d;
    }
    if (best < Infinity) {
      sumMin += best;
      countMin++;
    }
  }
  const spacing = countMin ? sumMin / countMin : 1.0;
  const qMax = (2.6 * 2 * Math.PI) / Math.max(spacing, 0.2);

  // Evaluate I(qx, qy) on an odd N x N grid
  const N = 65;
  const half = (N - 1) >> 1;
  const grid = new Float32Array(N * N);
  const us = new Float32Array(pts.length);
  const vs = new Float32Array(pts.length);
  const fs = new Float32Array(pts.length);
  let sumF = 0;
  for (let i = 0; i < pts.length; i++) {
    us[i] = pts[i].u;
    vs[i] = pts[i].v;
    fs[i] = pts[i].f;
    sumF += fs[i];
  }
  const invNorm = 1 / Math.max(sumF * sumF, 1e-6);

  let maxOffCenter = 1e-6;
  for (let iy = 0; iy <= half; iy++) {
    const qy = ((iy - half) / half) * qMax;
    for (let ix = 0; ix < N; ix++) {
      if (iy === half && ix > half) break;
      const qx = ((ix - half) / half) * qMax;
      let re = 0;
      let im = 0;
      for (let k = 0; k < pts.length; k++) {
        const ph = qx * us[k] + qy * vs[k];
        const w = fs[k];
        re += w * Math.cos(ph);
        im -= w * Math.sin(ph);
      }
      const intensity = (re * re + im * im) * invNorm;
      grid[iy * N + ix] = intensity;
      // Friedel symmetry: I(-q) = I(q)
      const my = N - 1 - iy;
      const mx = N - 1 - ix;
      grid[my * N + mx] = intensity;

      const rGrid = Math.hypot(ix - half, iy - half);
      if (rGrid > 3.5 && intensity > maxOffCenter) maxOffCenter = intensity;
    }
  }

  // Paint onto ImageData with logarithmic phosphor colormap (deep indigo -> cyan -> warm ivory/gold)
  const offCanvas = renderDiffraction._off || (renderDiffraction._off = document.createElement('canvas'));
  if (offCanvas.width !== N) {
    offCanvas.width = N;
    offCanvas.height = N;
  }
  const octx = offCanvas.getContext('2d');
  const img = octx.createImageData(N, N);
  const data = img.data;
  const scaleRef = Math.max(maxOffCenter, 0.03);

  for (let i = 0; i < N * N; i++) {
    const val = grid[i];
    // Compress dynamic range logarithmically so both main Bragg peaks and secondary rings glow clearly
    const t = Math.min(1, Math.log1p((val / scaleRef) * 18) / Math.log(19));
    const g2 = t * t;
    const p = i * 4;
    // Indigo (#080c24) -> Electric Sky (#5fd3ff) -> Warm Gold/White (#fff4cc)
    data[p] = Math.min(255, Math.round(8 + t * 90 + g2 * 165));
    data[p + 1] = Math.min(255, Math.round(12 + t * 185 + g2 * 60));
    data[p + 2] = Math.min(255, Math.round(36 + t * 210 + g2 * 10));
    data[p + 3] = 255;
  }
  octx.putImageData(img, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offCanvas, 0, 0, W, H);

  // Subtle reticle rings
  ctx.strokeStyle = 'rgba(127,208,242,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, W * 0.25, 0, Math.PI * 2);
  ctx.arc(W / 2, H / 2, W * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // Sharpness metric (high peak-to-background = sharp crystal/quasicrystal; low = amorphous/disordered)
  const order = maxOffCenter > 0.14 ? 'Sharp Bragg peaks (long-range order)' : maxOffCenter > 0.06 ? 'Semi-ordered peaks' : 'Diffuse rings (disordered)';
  return `${pts.length} sites · ${order}`;
}
