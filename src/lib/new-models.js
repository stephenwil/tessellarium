// New 3D & tessellation geometry engines:
// 1. Hat–Turtle–Spectre continuum Tile(a, b) via HTPF inflation + exact edge-BFS morphing
// 2. 3D Ammann–Kramer icosahedral quasicrystal (golden rhombohedra via 6D->3D multigrid)
// 3. Steel BCC <-> FCC Bain transformation with interstitial carbon & martensite quench
// 4. 3D Edge Dislocation slip (pure metal vs solute-pinned alloy)
// 5. Triply periodic minimal surfaces (Gyroid, Schwarz P, Schwarz D)

const H = Math.sqrt(3) / 2;
const PHI = (1 + Math.sqrt(5)) / 2;

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const unit3 = (a) => {
  const l = len3(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const slab = (P, c, h = 0.28) => {
  const Q = P.map((p) => [p[0], p[1]]);
  let s = 0;
  Q.forEach((p, i) => {
    const q = Q[(i + 1) % Q.length];
    s += p[0] * q[1] - q[0] * p[1];
  });
  if (s < 0) Q.reverse();
  const m = [Q.reduce((t, p) => t + p[0], 0) / Q.length, Q.reduce((t, p) => t + p[1], 0) / Q.length, 0];
  return { poly: Q, h, c, p: m };
};

// =========================================================================
// 1. Hat–Turtle–Spectre Continuum Tile(a, b)
// =========================================================================
// 13 edges of Tile(a, b): [type ('a'|'b'), mult, angleDeg]
// At a = 1, b = sqrt(3) this is the exact 13-gon Hat polykite.
const HAT_EDGES = [
  ['b', 1, -150],
  ['a', 1, -60],
  ['a', 2, 0],
  ['a', 1, 60],
  ['b', 1, -30],
  ['b', 1, 30],
  ['a', 1, 120],
  ['a', 1, 180],
  ['b', 1, 90],
  ['b', 1, 150],
  ['a', 1, -120],
  ['a', 1, 180],
  ['b', 1, -90],
];

export function hatPolygon(a, b) {
  let x = 0;
  let y = 0;
  const pts = [[0, 0]];
  for (let i = 0; i < HAT_EDGES.length - 1; i++) {
    const [kind, mult, deg] = HAT_EDGES[i];
    const r = (kind === 'a' ? a : b) * mult;
    const rad = (deg * Math.PI) / 180;
    x += r * Math.cos(rad);
    y += r * Math.sin(rad);
    pts.push([x, y]);
  }
  return pts;
}

// 2D affine transforms [a, b, c, d, e, f] -> (a*x + b*y + c, d*x + e*y + f)
const mMul = (A, B) => [
  A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2],
  A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5],
];
const mPt = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2], M[3] * p[0] + M[4] * p[1] + M[5]];
const mTrans = (tx, ty) => [1, 0, tx, 0, 1, ty];
const mRot = (ang) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [c, -s, 0, s, c, 0];
};
const mRotAbout = (p, ang) => mMul(mTrans(p[0], p[1]), mMul(mRot(ang), mTrans(-p[0], -p[1])));
const mMatchSeg = (p, q) => [q[0] - p[0], p[1] - q[1], p[0], q[1] - p[1], q[0] - p[0], p[1]];
const mInv = (M) => {
  const d = M[0] * M[4] - M[1] * M[3];
  return [M[4] / d, -M[1] / d, (M[1] * M[5] - M[2] * M[4]) / d, -M[3] / d, M[0] / d, (M[2] * M[3] - M[0] * M[5]) / d];
};
const mMatchTwo = (p1, q1, p2, q2) => mMul(mMatchSeg(p2, q2), mInv(mMatchSeg(p1, q1)));
const lineIntersect = (p1, q1, p2, q2) => {
  const d = (q2[1] - p2[1]) * (q1[0] - p1[0]) - (q2[0] - p2[0]) * (q1[1] - p1[1]);
  const u = ((q2[0] - p2[0]) * (p1[1] - p2[1]) - (q2[1] - p2[1]) * (p1[0] - p2[0])) / d;
  return [p1[0] + u * (q1[0] - p1[0]), p1[1] + u * (q1[1] - p1[1])];
};

let hatGraphCache = null;

function buildHatMorphGraph() {
  if (hatGraphCache) return hatGraphCache;

  const basePoly = hatPolygon(1, Math.sqrt(3)); // exact Hat scaled 2x vs half-unit hatviz (let's match hatviz scale: 0.5x!)
  // Wait: in hatviz, hexPt(1,0) = (1, 0), hexPt(0,1) = (0.5, hr3), and hat_outline has a=1, b=sqrt(3) directly!
  // Let's check: hexPt(0,0)->hexPt(-1,-1) = (-1.5, -hr3) length sqrt(3). Exact match with hatPolygon(1, sqrt(3))!
  const hr3 = H;
  const makeMeta = (shape, children) => ({ shape, children });

  const H_out = [[0, 0], [4, 0], [4.5, hr3], [2.5, 5 * hr3], [1.5, 5 * hr3], [-0.5, hr3]];
  const H0 = makeMeta(H_out, [
    { T: mMatchTwo(basePoly[5], basePoly[7], H_out[5], H_out[0]), leaf: 0 },
    { T: mMatchTwo(basePoly[9], basePoly[11], H_out[1], H_out[2]), leaf: 0 },
    { T: mMatchTwo(basePoly[5], basePoly[7], H_out[3], H_out[4]), leaf: 0 },
    { T: mMul(mTrans(2.5, hr3), mMul([-0.5, -hr3, 0, hr3, -0.5, 0], [0.5, 0, 0, 0, -0.5, 0])), leaf: 1 }, // reflected H1!
  ]);
  // Note: the first 3 children in H_init are scaled by 0.5 inside matchTwo (since H_out edge length = 1 vs basePoly 5->7? Let's check!).
  // Wait: basePoly[5]=(4,-2)->(3, -2*hr3), basePoly[7]=(4,0)->(4,0), dist = sqrt(1 + 3) = 2! H_out[5]=(-0.5, hr3)->H_out[0]=(0,0), dist = 1!
  // So matchTwo automatically scales by 0.5, matching the 4th child's [0.5, 0, 0, 0, -0.5, 0] scale!

  const T0 = makeMeta([[0, 0], [3, 0], [1.5, 3 * hr3]], [
    { T: [0.5, 0, 0.5, 0, 0.5, hr3], leaf: 2 },
  ]);
  const P0 = makeMeta([[0, 0], [4, 0], [3, 2 * hr3], [-1, 2 * hr3]], [
    { T: [0.5, 0, 1.5, 0, 0.5, hr3], leaf: 3 },
    { T: mMul(mTrans(0, 2 * hr3), mMul([0.5, hr3, 0, -hr3, 0.5, 0], [0.5, 0, 0, 0, 0.5, 0])), leaf: 3 },
  ]);
  const F0 = makeMeta([[0, 0], [3, 0], [3.5, hr3], [3, 2 * hr3], [-1, 2 * hr3]], [
    { T: [0.5, 0, 1.5, 0, 0.5, hr3], leaf: 4 },
    { T: mMul(mTrans(0, 2 * hr3), mMul([0.5, hr3, 0, -hr3, 0.5, 0], [0.5, 0, 0, 0, 0.5, 0])), leaf: 4 },
  ]);

  const rules = [
    ['H'], [0, 0, 'P', 2], [1, 0, 'H', 2], [2, 0, 'P', 2], [3, 0, 'H', 2], [4, 4, 'P', 2],
    [0, 4, 'F', 3], [2, 4, 'F', 3], [4, 1, 3, 2, 'F', 0], [8, 3, 'H', 0], [9, 2, 'P', 0],
    [10, 2, 'H', 0], [11, 4, 'P', 2], [12, 0, 'H', 2], [13, 0, 'F', 3], [14, 2, 'F', 1],
    [15, 3, 'H', 4], [8, 2, 'F', 1], [17, 3, 'H', 0], [18, 2, 'P', 0], [19, 2, 'H', 2],
    [20, 4, 'F', 3], [20, 0, 'P', 2], [22, 0, 'H', 2], [23, 4, 'F', 3], [23, 0, 'F', 3],
    [16, 0, 'P', 2], [9, 4, 0, 2, 'T', 2], [4, 0, 'F', 3],
  ];

  const recentre = (meta) => {
    const cx = meta.shape.reduce((s, p) => s + p[0], 0) / meta.shape.length;
    const cy = meta.shape.reduce((s, p) => s + p[1], 0) / meta.shape.length;
    meta.shape = meta.shape.map((p) => [p[0] - cx, p[1] - cy]);
    const M = mTrans(-cx, -cy);
    meta.children = meta.children.map((ch) => ({ ...ch, T: mMul(M, ch.T) }));
    return meta;
  };

  const inflate = ([Hm, Tm, Pm, Fm]) => {
    const shapes = { H: Hm, T: Tm, P: Pm, F: Fm };
    const chs = [];
    for (const r of rules) {
      if (r.length === 1) {
        chs.push({ T: [1, 0, 0, 0, 1, 0], geom: shapes[r[0]] });
      } else if (r.length === 4) {
        const poly = chs[r[0]].geom.shape;
        const Tm2 = chs[r[0]].T;
        const P = mPt(Tm2, poly[(r[1] + 1) % poly.length]);
        const Q = mPt(Tm2, poly[r[1]]);
        const nshp = shapes[r[2]];
        const np = nshp.shape;
        chs.push({ T: mMatchTwo(np[r[3]], np[(r[3] + 1) % np.length], P, Q), geom: nshp });
      } else {
        const chP = chs[r[0]];
        const chQ = chs[r[2]];
        const P = mPt(chQ.T, chQ.geom.shape[r[3]]);
        const Q = mPt(chP.T, chP.geom.shape[r[1]]);
        const nshp = shapes[r[4]];
        const np = nshp.shape;
        chs.push({ T: mMatchTwo(np[r[5]], np[(r[5] + 1) % np.length], P, Q), geom: nshp });
      }
    }
    const ev = (i, j) => mPt(chs[i].T, chs[i].geom.shape[j]);
    const bps1 = ev(8, 2);
    const bps2 = ev(21, 2);
    const rbps = mPt(mRotAbout(bps1, (-2 * Math.PI) / 3), bps2);
    const p72 = ev(7, 2);
    const p252 = ev(25, 2);
    const llc = lineIntersect(bps1, rbps, ev(6, 2), p72);
    let w = [ev(6, 2)[0] - llc[0], ev(6, 2)[1] - llc[1]];
    const nH = [llc, bps1];
    w = mPt(mRot(-Math.PI / 3), w);
    nH.push([nH[1][0] + w[0], nH[1][1] + w[1]]);
    nH.push(ev(14, 2));
    w = mPt(mRot(-Math.PI / 3), w);
    nH.push([nH[3][0] - w[0], nH[3][1] - w[1]]);
    nH.push(ev(6, 2));
    const newH = recentre(makeMeta(nH, [0, 9, 16, 27, 26, 6, 1, 8, 10, 15].map((i) => chs[i])));
    const newP = recentre(makeMeta([p72, [p72[0] + bps1[0] - llc[0], p72[1] + bps1[1] - llc[1]], bps1, llc], [7, 2, 3, 4, 28].map((i) => chs[i])));
    const newF = recentre(makeMeta([bps2, ev(24, 2), ev(25, 0), p252, [p252[0] + llc[0] - bps1[0], p252[1] + llc[1] - bps1[1]]], [21, 20, 22, 23, 24, 25].map((i) => chs[i])));
    const AAA = nH[2];
    const BBB = [nH[1][0] + nH[4][0] - nH[5][0], nH[1][1] + nH[4][1] - nH[5][1]];
    const CCC = mPt(mRotAbout(BBB, -Math.PI / 3), AAA);
    const newT = recentre(makeMeta([BBB, CCC, AAA], [chs[11]]));
    return [newH, newT, newP, newF];
  };

  let state = [H0, T0, P0, F0];
  state = inflate(state);
  state = inflate(state);

  // Collect all leaves from state[0] (super-H, ~290 tiles!)
  const leaves = [];
  const collect = (node, M) => {
    for (const ch of node.children) {
      const T = mMul(M, ch.T);
      if (ch.leaf !== undefined) {
        // Normalize linear part to pure rotation/reflection (undo the 0.5 scale)
        const sx = Math.hypot(T[0], T[3]);
        const lin = [T[0] / sx, T[1] / sx, T[3] / sx, T[4] / sx];
        const pts = basePoly.map((p) => {
          const q = mPt(T, p);
          return [q[0] / sx, q[1] / sx];
        });
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        leaves.push({ lin, pts, cx, cy, leaf: ch.leaf, dist: Math.hypot(cx, cy) });
      } else {
        collect(ch.geom, T);
      }
    }
  };
  collect(state[0], [1, 0, 0, 0, 1, 0]);
  leaves.sort((a, b) => a.dist - b.dist);

  // Build exact vertex-matching BFS tree so morphing to ANY (a, b) keeps every tile locked edge-to-edge!
  const vKey = (p) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;
  const byVert = new Map();
  leaves.forEach((tile, ti) => {
    tile.pts.forEach((p, vi) => {
      const k = vKey(p);
      if (!byVert.has(k)) byVert.set(k, []);
      byVert.get(k).push([ti, vi]);
    });
  });

  // BFS from central tile 0
  const visited = new Uint8Array(leaves.length);
  const steps = [{ idx: 0, parent: -1, pVert: 0, cVert: 0, lin: leaves[0].lin, leaf: leaves[0].leaf }];
  visited[0] = 1;
  let head = 0;
  while (head < steps.length) {
    const cur = steps[head++];
    const ti = cur.idx;
    const tile = leaves[ti];
    for (let vi = 0; vi < tile.pts.length; vi++) {
      const matches = byVert.get(vKey(tile.pts[vi])) || [];
      for (const [ni, nvi] of matches) {
        if (visited[ni]) continue;
        // Verify they actually share at least 2 vertices (an edge) or just a clean matching corner
        // Note: in Tile(a, b), every shared vertex between adjacent tiles in Hat remains coincident for ALL (a, b)
        // because every edge vector along the shared path decomposes into identical (a, b) components!
        // Requiring 2 shared vertices (a shared edge) guarantees we never jump across a pinch vertex!
        const nextTile = leaves[ni];
        let shared = 0;
        for (let a = 0; a < tile.pts.length; a++) {
          for (let b = 0; b < nextTile.pts.length; b++) {
            if (Math.hypot(tile.pts[a][0] - nextTile.pts[b][0], tile.pts[a][1] - nextTile.pts[b][1]) < 1e-3) shared++;
          }
        }
        if (shared >= 2) {
          visited[ni] = 1;
          steps.push({ idx: ni, parent: ti, pVert: vi, cVert: nvi, lin: nextTile.lin, leaf: nextTile.leaf });
        }
      }
    }
  }

  hatGraphCache = steps;
  return steps;
}

export function hatContinuum(n, morphT = 0.366) {
  const steps = buildHatMorphGraph();
  const t = Math.max(0.03, Math.min(0.97, morphT));
  // Normalize scale so tile area stays roughly constant across the whole morph
  const rawA = t;
  const rawB = 1 - t;
  const rawPoly = hatPolygon(rawA, rawB);
  const rawArea = Math.abs(
    rawPoly.reduce((s, p, i) => {
      const q = rawPoly[(i + 1) % rawPoly.length];
      return s + p[0] * q[1] - q[0] * p[1];
    }, 0) / 2,
  );
  const scale = Math.sqrt(1.1 / Math.max(rawArea, 1e-6));
  const poly = rawPoly.map((p) => [p[0] * scale, p[1] * scale]);

  const placed = new Array(steps.length);
  const byIdx = new Map();
  const applyLin = (L, p) => [L[0] * p[0] + L[1] * p[1], L[2] * p[0] + L[3] * p[1]];

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    let tx = 0;
    let ty = 0;
    if (st.parent >= 0) {
      const par = byIdx.get(st.parent);
      const pv = par.pts[st.pVert];
      const cv = applyLin(st.lin, poly[st.cVert]);
      tx = pv[0] - cv[0];
      ty = pv[1] - cv[1];
    }
    const pts = poly.map((p) => {
      const q = applyLin(st.lin, p);
      return [q[0] + tx, q[1] + ty];
    });
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    // Colour: 0 = reflected H1 (coral), 1 = H unreflected (sky), 2 = T (sand), 3 = P (white), 4 = F (lavender)
    const colorIdx = st.leaf === 1 ? 0 : st.leaf === 0 ? 1 : st.leaf === 2 ? 2 : st.leaf === 3 ? 3 : 4;
    const entry = { pts, cx, cy, c: colorIdx };
    placed[i] = entry;
    byIdx.set(st.idx, entry);
  }

  // Center around the mean of the first 20 tiles and pick nearest N
  const cx0 = placed[0].cx;
  const cy0 = placed[0].cy;
  const N = [12, 34, 80, 160][n - 1];
  return placed
    .map((e) => ({ ...e, d: Math.hypot(e.cx - cx0, e.cy - cy0) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, N)
    .map((e) => slab(e.pts.map((p) => [p[0] - cx0, p[1] - cy0]), e.c));
}

// =========================================================================
// 2. 3D Ammann–Kramer Quasicrystal (Golden Rhombohedra)
// =========================================================================
export function quasicrystal3D(n) {
  const E = [
    [1, PHI, 0], [-1, PHI, 0], [0, 1, PHI],
    [0, -1, PHI], [PHI, 0, 1], [PHI, 0, -1],
  ].map(unit3);
  const gamma = [0.21, 0.37, 0.13, 0.43, 0.29, 0.17];

  const solve3 = (A, b) => {
    const M = A.map((r, i) => [...r, b[i]]);
    for (let i = 0; i < 3; i++) {
      let p = i;
      for (let j = i; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
      [M[i], M[p]] = [M[p], M[i]];
      if (Math.abs(M[i][i]) < 1e-10) return null;
      for (let j = 0; j < 3; j++) {
        if (j !== i) {
          const f = M[j][i] / M[i][i];
          for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k];
        }
      }
    }
    return M.map((r, i) => r[3] / r[i]);
  };

  const R = n <= 2 ? 1 : 2;
  const targetCount = [12, 32, 68, 120][n - 1];
  const raw = [];
  const seen = new Set();

  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      for (let k = j + 1; k < 6; k++) {
        let e1 = E[i], e2 = E[j], e3 = E[k];
        let det = dot3(e1, cross3(e2, e3));
        if (det < 0) {
          [e2, e3] = [e3, e2];
          det = -det;
        }
        const prolate = det > 0.5;
        for (let ni = -R; ni <= R; ni++) {
          for (let nj = -R; nj <= R; nj++) {
            for (let nk = -R; nk <= R; nk++) {
              const x = solve3([E[i], E[j], E[k]], [ni + gamma[i], nj + gamma[j], nk + gamma[k]]);
              if (!x) continue;
              const m = E.map((e, r) => (r === i ? ni : r === j ? nj : r === k ? nk : Math.floor(dot3(e, x) - gamma[r])));
              const o = [0, 0, 0];
              for (let r = 0; r < 6; r++) {
                o[0] += m[r] * E[r][0];
                o[1] += m[r] * E[r][1];
                o[2] += m[r] * E[r][2];
              }
              const center = [0, 1, 2].map((c) => o[c] + 0.5 * (e1[c] + e2[c] + e3[c]));
              const key = center.map((v) => Math.round(v * 200)).join();
              if (seen.has(key)) continue;
              seen.add(key);

              // 8 corners of the parallelepiped (e1, e2, e3 right-handed!)
              const v = (a, b, c) => [
                o[0] + a * e1[0] + b * e2[0] + c * e3[0],
                o[1] + a * e1[1] + b * e2[1] + c * e3[1],
                o[2] + a * e1[2] + b * e2[2] + c * e3[2],
              ];
              const p000 = v(0, 0, 0), p100 = v(1, 0, 0), p010 = v(0, 1, 0), p110 = v(1, 1, 0);
              const p001 = v(0, 0, 1), p101 = v(1, 0, 1), p011 = v(0, 1, 1), p111 = v(1, 1, 1);
              // 6 outward-wound rhombic faces
              const faces = [
                [p000, p010, p110, p100], // -e3
                [p001, p101, p111, p011], // +e3
                [p000, p100, p101, p001], // -e2
                [p010, p011, p111, p110], // +e2
                [p000, p001, p011, p010], // -e1
                [p100, p110, p111, p101], // +e1
              ];
              raw.push({ f: faces, c: prolate ? 0 : 1, p: center, d: len3(center) });
            }
          }
        }
      }
    }
  }

  return raw.sort((a, b) => a.d - b.d).slice(0, targetCount);
}

// =========================================================================
// 3. Steel Phase Transition (Iron BCC <-> FCC Bain Path + Carbon Quench)
// =========================================================================
export function steelPhaseInfo(tempC, quenched) {
  if (quenched) {
    return {
      phase: 'Martensite (quenched steel)',
      lattice: 'Body-centred tetragonal (BCT)',
      solubility: 'Trapped ~0.8% C (supersaturated)',
      ratio: 1.09,
      carbonOn: true,
    };
  }
  if (tempC >= 912) {
    return {
      phase: 'Austenite (γ-iron, hot)',
      lattice: 'Face-centred cubic (FCC)',
      solubility: 'Up to 2.14% C dissolves easily',
      ratio: Math.SQRT2,
      carbonOn: true,
    };
  }
  // Smooth Bain transition between 860 °C and 912 °C
  const u = Math.max(0, Math.min(1, (tempC - 860) / 52));
  const smooth = u * u * (3 - 2 * u);
  return {
    phase: tempC > 860 ? 'Transitioning BCC → FCC' : 'Ferrite (α-iron, cool)',
    lattice: 'Body-centred cubic (BCC)',
    solubility: 'Only 0.02% C fits in the tight gaps',
    ratio: 1 + (Math.SQRT2 - 1) * smooth,
    carbonOn: tempC > 885,
  };
}

export function steelAtoms(n, tempC = 20, quenched = false) {
  const info = steelPhaseInfo(tempC, quenched);
  // Bain path: BCT cell with a = c / ratio, keeping atomic volume constant (a^2 * c = 1)
  const r = info.ratio;
  const a = Math.cbrt(1 / r);
  const c = a * r;
  const feR = (Math.sqrt(2 * a * a + c * c) / 4) * 0.96;
  const cR = feR * 0.36;
  const A = [];

  for (let x = 0; x <= n; x++) {
    for (let y = 0; y <= n; y++) {
      for (let z = 0; z <= n; z++) {
        // Iron corner atom
        A.push({ p: [x * a, y * a, z * c], s: 0, r: feR, c: 0, l: (z * 2) % 2 });
        // Iron body-center atom
        if (x < n && y < n && z < n) {
          A.push({ p: [(x + 0.5) * a, (y + 0.5) * a, (z + 0.5) * c], s: 0, r: feR, c: 0, l: 1 });
        }
        // Octahedral interstitial carbon sites (face-centers of z-edges & vertical edges)
        if (info.carbonOn && x < n && y < n && z < n) {
          // Place carbon in a subset of octahedral cavities so it reads clearly (~12% of cells)
          if ((x + y + z) % 2 === 0) {
            A.push({ p: [(x + 0.5) * a, (y + 0.5) * a, z * c], s: 1, r: cR, c: 1, l: 0 });
          }
          if (quenched && (x + y + z) % 2 === 1) {
            A.push({ p: [x * a, (y + 0.5) * a, (z + 0.5) * c], s: 1, r: cR, c: 1, l: 1 });
          }
        }
      }
    }
  }
  return A;
}

// =========================================================================
// 4. Metal Dislocation Slip (Edge Dislocation gliding across a crystal)
// =========================================================================
export function dislocationAtoms(n, glidePct = 25, pinned = false) {
  const cols = [7, 9, 11, 13][n - 1];
  const rows = [6, 7, 8, 9][n - 1];
  const layers = [2, 2, 3, 3][n - 1];
  const slipY = Math.floor(rows / 2) - 0.5;
  // Core x position along the crystal; if pinned by a solute atom at x = cols*0.52, it stops just before it!
  const pinX = cols * 0.52;
  const targetX = 1.2 + (cols - 3.4) * (glidePct / 100);
  const coreX = pinned ? Math.min(targetX, pinX - 0.85) : targetX;

  const A = [];
  const atomR = 0.44;
  const half = (cols - 1) / 2;

  for (let z = 0; z < layers; z++) {
    // Upper half has (cols + 1) columns (the extra half-plane!); lower half has (cols) columns
    for (let y = 0; y < rows; y++) {
      const upper = y > slipY;
      const count = upper ? cols + 1 : cols;
      for (let i = 0; i < count; i++) {
        // Base x: upper half compressed by 1 unit over the width around coreX
        let x0;
        if (upper) {
          // Smooth Peierls-Nabarro-like arctan displacement transitioning the extra half-plane at coreX
          const nominal = i - 0.5;
          const dx = nominal - coreX;
          const shift = -0.5 * (Math.atan(dx / 0.85) / (Math.PI / 2));
          x0 = nominal + shift;
        } else {
          const nominal = i;
          const dx = nominal - coreX;
          const shift = 0.5 * (Math.atan(dx / 0.85) / (Math.PI / 2));
          x0 = nominal + shift;
        }
        // Slight vertical bulge right above/below the dislocation core
        const dyCore = y - slipY;
        const dxCore = x0 - coreX;
        const dist2 = dxCore * dxCore + dyCore * dyCore;
        const bulgeY = (dyCore / (dist2 + 1.2)) * 0.28;

        // Highlight the atoms closest to the dislocation core (extra half-plane tip)
        const nearCore = upper && Math.abs(x0 - coreX) < 0.55;
        // Highlight one pinned solute atom (larger brass/zinc atom) just below the slip plane
        const isSolute = pinned && !upper && y === Math.floor(slipY) && i === Math.round(pinX);

        A.push({
          p: [x0 - half, z * 0.96, y * 0.92 + bulgeY],
          s: isSolute ? 2 : nearCore ? 1 : 0,
          r: isSolute ? atomR * 1.28 : atomR,
          c: isSolute ? 2 : nearCore ? 1 : 0,
          l: y % 2,
        });
      }
    }
  }
  return A;
}

// =========================================================================
// 5. Triply Periodic Minimal Surfaces (Gyroid, Schwarz P, Schwarz D)
// =========================================================================
export const TPMS_FN = {
  gyroid: {
    f: (x, y, z) => Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x),
    grad: ([x, y, z]) =>
      unit3([
        Math.cos(x) * Math.cos(y) - Math.sin(z) * Math.sin(x),
        Math.cos(y) * Math.cos(z) - Math.sin(x) * Math.sin(y),
        Math.cos(z) * Math.cos(x) - Math.sin(y) * Math.sin(z),
      ]),
    thickness: 0.28,
  },
  schwarzp: {
    f: (x, y, z) => Math.cos(x) + Math.cos(y) + Math.cos(z),
    grad: ([x, y, z]) => unit3([-Math.sin(x), -Math.sin(y), -Math.sin(z)]),
    thickness: 0.32,
  },
  schwarzd: {
    f: (x, y, z) =>
      Math.sin(x) * Math.sin(y) * Math.sin(z) +
      Math.sin(x) * Math.cos(y) * Math.cos(z) +
      Math.cos(x) * Math.sin(y) * Math.cos(z) +
      Math.cos(x) * Math.cos(y) * Math.sin(z),
    grad: ([x, y, z]) =>
      unit3([
        Math.cos(x) * Math.sin(y) * Math.sin(z) +
          Math.cos(x) * Math.cos(y) * Math.cos(z) -
          Math.sin(x) * Math.sin(y) * Math.cos(z) -
          Math.sin(x) * Math.cos(y) * Math.sin(z),
        Math.sin(x) * Math.cos(y) * Math.sin(z) -
          Math.sin(x) * Math.sin(y) * Math.cos(z) +
          Math.cos(x) * Math.cos(y) * Math.cos(z) -
          Math.cos(x) * Math.sin(y) * Math.sin(z),
        Math.sin(x) * Math.sin(y) * Math.cos(z) -
          Math.sin(x) * Math.cos(y) * Math.sin(z) -
          Math.cos(x) * Math.sin(y) * Math.sin(z) +
          Math.cos(x) * Math.cos(y) * Math.cos(z),
      ]),
    thickness: 0.24,
  },
};

export function tpmsMeshData(kind, n) {
  const spec = TPMS_FN[kind] || TPMS_FN.gyroid;
  const N = 13 * n;
  const h = (n * 2 * Math.PI) / N;
  const { f, grad } = spec;
  const v = [];
  const nr = [];
  const C8 = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const TT = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  const k = 1 / (2 * Math.PI);

  const tri = (a, b, c) => {
    const G = [a, b, c].map(grad);
    if (dot3(cross3(sub3(b, a), sub3(c, a)), G[0]) < 0) [b, c, G[1], G[2]] = [c, b, G[2], G[1]];
    for (const q of [a, b, c]) v.push(q[0] * k, q[1] * k, q[2] * k);
    nr.push(...G[0], ...G[1], ...G[2]);
  };

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      for (let l = 0; l < N; l++) {
        const c = C8.map((o) => [(i + o[0]) * h, (j + o[1]) * h, (l + o[2]) * h]);
        const w = c.map((q) => f(q[0], q[1], q[2]) + 1e-7);
        if (w.every((x) => x > 0) || w.every((x) => x < 0)) continue;
        for (const t of TT) {
          const a = t.filter((x) => w[x] > 0);
          const b = t.filter((x) => w[x] <= 0);
          if (!a.length || !b.length) continue;
          const m = (p, q) => add3(c[p], sub3(c[q], c[p]), w[p] / (w[p] - w[q]));
          if (a.length === 1) tri(...b.map((q) => m(a[0], q)));
          else if (b.length === 1) tri(...a.map((q) => m(q, b[0])));
          else {
            const p = [m(a[0], b[0]), m(a[0], b[1]), m(a[1], b[1]), m(a[1], b[0])];
            tri(p[0], p[1], p[2]);
            tri(p[0], p[2], p[3]);
          }
        }
      }
    }
  }
  return { v, nr };
}
