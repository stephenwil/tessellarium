import * as THREE from 'three';
import { TPMS_FN } from './new-models.js';

// =========================================================================
// 2D Polygon inward offset (clearance gap for 3D printing flat tiles)
// =========================================================================
export function insetPolygon(poly, d) {
  if (!d || d <= 0 || poly.length < 3) return poly;
  const n = poly.length;
  // Ensure CCW winding
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const pts = area < 0 ? [...poly].reverse() : poly;

  // Offset each edge inward along left-hand unit normal (-dy, dx)/len
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    if (l < 1e-9) continue;
    const nx = -dy / l, ny = dx / l;
    lines.push({
      p: [a[0] + nx * d, a[1] + ny * d],
      dir: [dx / l, dy / l],
      n: [nx, ny],
    });
  }
  const m = lines.length;
  if (m < 3) return poly;

  const out = [];
  for (let i = 0; i < m; i++) {
    const l1 = lines[(i + m - 1) % m];
    const l2 = lines[i];
    const det = l1.dir[0] * l2.dir[1] - l1.dir[1] * l2.dir[0];
    if (Math.abs(det) < 1e-5) {
      // Nearly collinear edges: average offset point
      out.push([(l1.p[0] + l2.p[0]) / 2, (l1.p[1] + l2.p[1]) / 2]);
    } else {
      const rx = l2.p[0] - l1.p[0], ry = l2.p[1] - l1.p[1];
      const t = (rx * l2.dir[1] - ry * l2.dir[0]) / det;
      const ix = l1.p[0] + t * l1.dir[0];
      const iy = l1.p[1] + t * l1.dir[1];
      // Miter clamp to prevent huge spikes on acute corners
      const orig = pts[i];
      const dist = Math.hypot(ix - orig[0], iy - orig[1]);
      if (dist > d * 3.5) {
        const s = (d * 3.5) / dist;
        out.push([orig[0] + (ix - orig[0]) * s, orig[1] + (iy - orig[1]) * s]);
      } else {
        out.push([ix, iy]);
      }
    }
  }
  return out;
}

/**
 * Build printable extruded flat tile meshes (already in mm!) with optional
 * clearance shrink, 45-degree chamfer bevels, and optional puzzle tray.
 * Returns array of { name, color, meshes: THREE.Mesh[] } plus disposable geometries.
 */
export function buildPrintableFlatGroups(pieces, {
  targetSizeMm = 110,
  thicknessMm = 4,
  clearanceMm = 0.2,
  bevel = true,
  includeTray = false,
  spreadFactor = 1,
  mid = [0, 0, 0],
  colours = ['#ff7a4d', '#7fd0f2', '#ffe2a0', '#f7f8ff'],
} = {}) {
  // Compute world XY bounds of all pieces
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const worldPolys = pieces.map((p) => {
    const ox = (p.p[0] - mid[0]) * spreadFactor;
    const oy = (p.p[1] - mid[1]) * spreadFactor;
    const poly = p.poly.map((v) => {
      const x = v[0] - p.p[0] + ox;
      const y = v[1] - p.p[1] + oy;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      return [x, y];
    });
    return { poly, c: p.c || 0 };
  });

  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const xyScale = targetSizeMm / Math.max(dx, dy);

  const bevelSz = bevel ? Math.min(0.55, thicknessMm * 0.14) : 0;
  const coreDepth = Math.max(0.4, thicknessMm - 2 * bevelSz);
  const shrink = clearanceMm / 2;

  const byColor = new Map();
  const disposables = [];

  for (const item of worldPolys) {
    const scaled = item.poly.map((v) => [(v[0] - cx) * xyScale, (v[1] - cy) * xyScale]);
    const finalPoly = shrink > 0 ? insetPolygon(scaled, shrink) : scaled;
    const shape = new THREE.Shape(finalPoly.map((v) => new THREE.Vector2(v[0], v[1])));
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: coreDepth,
      bevelEnabled: bevel && bevelSz > 0,
      bevelThickness: bevelSz,
      bevelSize: bevelSz,
      bevelSegments: 1,
    });
    // Lift so bottom bevel rests cleanly at z = 0
    geom.translate(0, 0, bevelSz);
    disposables.push(geom);

    const hex = colours[item.c % colours.length] || '#ff7a4d';
    if (!byColor.has(hex)) byColor.set(hex, []);
    byColor.get(hex).push(new THREE.Mesh(geom));
  }

  const groups = [...byColor.entries()].map(([color, meshes], idx) => ({
    name: `Tiles Colour ${idx + 1}`,
    color,
    meshes,
  }));

  if (includeTray) {
    const wMm = dx * xyScale;
    const hMm = dy * xyScale;
    const margin = Math.max(0.6, clearanceMm + 0.5);
    const wall = 6;
    const baseH = 2;
    const trayW = wMm + 2 * (margin + wall);
    const trayH = hMm + 2 * (margin + wall);
    const innerW = wMm + 2 * margin;
    const innerH = hMm + 2 * margin;
    const offsetX = wMm / 2 + trayW / 2 + 10;

    const roundedRect = (w, h, r) => {
      const s = new THREE.Shape();
      const hw = w / 2, hh = h / 2;
      const cr = Math.min(r, hw * 0.4, hh * 0.4);
      s.moveTo(-hw + cr, -hh);
      s.lineTo(hw - cr, -hh);
      s.absarc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0, false);
      s.lineTo(hw, hh - cr);
      s.absarc(hw - cr, hh - cr, cr, 0, Math.PI / 2, false);
      s.lineTo(-hw + cr, hh);
      s.absarc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI, false);
      s.lineTo(-hw, -hh + cr);
      s.absarc(-hw + cr, -hh + cr, cr, Math.PI, Math.PI * 1.5, false);
      return s;
    };

    const baseGeom = new THREE.ExtrudeGeometry(roundedRect(trayW, trayH, 4), { depth: baseH, bevelEnabled: false });
    baseGeom.translate(offsetX, 0, 0);

    const rimShape = roundedRect(trayW, trayH, 4);
    const hole = new THREE.Path();
    const ihw = innerW / 2, ihh = innerH / 2, ir = 1.5;
    hole.moveTo(-ihw + ir, -ihh);
    hole.lineTo(ihw - ir, -ihh);
    hole.absarc(ihw - ir, -ihh + ir, ir, -Math.PI / 2, 0, false);
    hole.lineTo(ihw, ihh - ir);
    hole.absarc(ihw - ir, ihh - ir, ir, 0, Math.PI / 2, false);
    hole.lineTo(-ihw + ir, ihh);
    hole.absarc(-ihw + ir, ihh - ir, ir, Math.PI / 2, Math.PI, false);
    hole.lineTo(-ihw, -ihh + ir);
    hole.absarc(-ihw + ir, -ihh + ir, ir, Math.PI, Math.PI * 1.5, false);
    rimShape.holes.push(hole);

    const rimGeom = new THREE.ExtrudeGeometry(rimShape, { depth: thicknessMm, bevelEnabled: false });
    rimGeom.translate(offsetX, 0, baseH);

    disposables.push(baseGeom, rimGeom);
    groups.push({
      name: 'Puzzle Tray',
      color: '#1b2354',
      meshes: [new THREE.Mesh(baseGeom), new THREE.Mesh(rimGeom)],
    });
  }

  return { groups, disposables };
}

// =========================================================================
// Triangle extraction + scaling helper shared by STL and 3MF
// =========================================================================
function collectScaledGroups(groups, { targetSizeMm = 100, flatThicknessMm = null, preScaledMm = false } = {}) {
  const rawGroups = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();

  for (const grp of groups) {
    const tris = [];
    for (const mesh of grp.meshes) {
      if (!mesh || !mesh.geometry) continue;
      mesh.updateMatrixWorld(true);
      const mat = mesh.matrixWorld;
      const flipWinding = mat.determinant() < 0;
      const geom = mesh.geometry;
      const pos = geom.getAttribute('position');
      if (!pos) continue;
      const idx = geom.getIndex();
      const count = idx ? idx.count : pos.count;

      for (let i = 0; i < count; i += 3) {
        const a = idx ? idx.getX(i) : i;
        const b = idx ? idx.getX(i + 1) : i + 1;
        const c = idx ? idx.getX(i + 2) : i + 2;
        v0.fromBufferAttribute(pos, a).applyMatrix4(mat);
        v1.fromBufferAttribute(pos, b).applyMatrix4(mat);
        v2.fromBufferAttribute(pos, c).applyMatrix4(mat);
        const tri = flipWinding
          ? [v0.x, v0.y, v0.z, v2.x, v2.y, v2.z, v1.x, v1.y, v1.z]
          : [v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z];
        tris.push(tri);
        for (let k = 0; k < 9; k += 3) {
          if (tri[k] < minX) minX = tri[k];
          if (tri[k] > maxX) maxX = tri[k];
          if (tri[k + 1] < minY) minY = tri[k + 1];
          if (tri[k + 1] > maxY) maxY = tri[k + 1];
          if (tri[k + 2] < minZ) minZ = tri[k + 2];
          if (tri[k + 2] > maxZ) maxZ = tri[k + 2];
        }
      }
    }
    if (tris.length) rawGroups.push({ name: grp.name, color: grp.color || '#ff7a4d', tris });
  }

  if (!rawGroups.length) throw new Error('No geometry to export');

  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const dz = maxZ - minZ || 1;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const xyScale = preScaledMm ? 1 : targetSizeMm / (flatThicknessMm ? Math.max(dx, dy) : Math.max(dx, dy, dz));
  const zScale = preScaledMm ? 1 : flatThicknessMm ? flatThicknessMm / dz : xyScale;

  let totalTris = 0;
  const scaledGroups = rawGroups.map((g) => {
    const valid = [];
    for (const t of g.tris) {
      const ax = (t[0] - cx) * xyScale, ay = (t[1] - cy) * xyScale, az = (t[2] - minZ) * zScale;
      const bx = (t[3] - cx) * xyScale, by = (t[4] - cy) * xyScale, bz = (t[5] - minZ) * zScale;
      const cx2 = (t[6] - cx) * xyScale, cy2 = (t[7] - cy) * xyScale, cz2 = (t[8] - minZ) * zScale;
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx2 - ax, vy = cy2 - ay, vz = cz2 - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-15) continue;
      valid.push([nx / nl, ny / nl, nz / nl, ax, ay, az, bx, by, bz, cx2, cy2, cz2]);
    }
    totalTris += valid.length;
    return { name: g.name, color: g.color, tris: valid };
  });

  return {
    groups: scaledGroups,
    totalTris,
    sizeMm: [dx * xyScale, dy * xyScale, dz * zScale],
  };
}

/**
 * Binary STL encoder (supports either flat THREE.Mesh[] or colour-grouped objects).
 */
export function meshesToBinarySTL(meshesOrGroups, options = {}) {
  const groups =
    Array.isArray(meshesOrGroups) && meshesOrGroups[0]?.meshes
      ? meshesOrGroups
      : [{ name: 'Model', color: '#ff7a4d', meshes: meshesOrGroups }];
  const { groups: scaled, totalTris, sizeMm } = collectScaledGroups(groups, options);

  const buf = new ArrayBuffer(84 + totalTris * 50);
  const view = new DataView(buf);
  const header = `Shapes that fit - ${options.label || 'model'} (mm)`.slice(0, 79);
  for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i));
  view.setUint32(80, totalTris, true);

  let off = 84;
  for (const g of scaled) {
    for (const v of g.tris) {
      for (let i = 0; i < 12; i++) {
        view.setFloat32(off, v[i], true);
        off += 4;
      }
      view.setUint16(off, 0, true);
      off += 2;
    }
  }
  return { buffer: buf, triangles: totalTris, sizeMm };
}

// =========================================================================
// Pure-JS Multicolour 3MF writer (ZIP Store + IEEE CRC32 + 3MF Core XML)
// =========================================================================
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeZip(files) {
  const enc = new TextEncoder();
  const entries = files.map(([name, content]) => {
    const nameBytes = enc.encode(name);
    const data = typeof content === 'string' ? enc.encode(content) : content;
    return { nameBytes, data, crc: crc32(data) };
  });

  let total = 22;
  for (const e of entries) total += 30 + e.nameBytes.length + e.data.length + 46 + e.nameBytes.length;

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let off = 0;
  const offsets = [];

  for (const e of entries) {
    offsets.push(off);
    view.setUint32(off, 0x04034b50, true); // Local file header signature
    view.setUint16(off + 4, 20, true); // Version needed
    view.setUint16(off + 6, 0, true); // Flags
    view.setUint16(off + 8, 0, true); // Method: store
    view.setUint16(off + 10, 0, true); // Mod time
    view.setUint16(off + 12, 0, true); // Mod date
    view.setUint32(off + 14, e.crc, true);
    view.setUint32(off + 18, e.data.length, true);
    view.setUint32(off + 22, e.data.length, true);
    view.setUint16(off + 26, e.nameBytes.length, true);
    view.setUint16(off + 28, 0, true);
    off += 30;
    out.set(e.nameBytes, off);
    off += e.nameBytes.length;
    out.set(e.data, off);
    off += e.data.length;
  }

  const cdStart = off;
  entries.forEach((e, idx) => {
    view.setUint32(off, 0x02014b50, true); // Central directory signature
    view.setUint16(off + 4, 20, true);
    view.setUint16(off + 6, 20, true);
    view.setUint16(off + 8, 0, true);
    view.setUint16(off + 10, 0, true);
    view.setUint16(off + 12, 0, true);
    view.setUint16(off + 14, 0, true);
    view.setUint32(off + 16, e.crc, true);
    view.setUint32(off + 20, e.data.length, true);
    view.setUint32(off + 24, e.data.length, true);
    view.setUint16(off + 28, e.nameBytes.length, true);
    view.setUint16(off + 30, 0, true);
    view.setUint16(off + 32, 0, true);
    view.setUint16(off + 34, 0, true);
    view.setUint16(off + 36, 0, true);
    view.setUint32(off + 38, 0, true);
    view.setUint32(off + 42, offsets[idx], true);
    off += 46;
    out.set(e.nameBytes, off);
    off += e.nameBytes.length;
  });

  const cdSize = off - cdStart;
  view.setUint32(off, 0x06054b50, true); // End of central directory
  view.setUint16(off + 4, 0, true);
  view.setUint16(off + 6, 0, true);
  view.setUint16(off + 8, entries.length, true);
  view.setUint16(off + 10, entries.length, true);
  view.setUint32(off + 12, cdSize, true);
  view.setUint32(off + 16, cdStart, true);
  view.setUint16(off + 20, 0, true);

  return out.buffer;
}

const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const normHex = (c) => {
  const s = String(c || '#ff7a4d').replace('#', '');
  return '#' + (s.length === 3 ? s.split('').map((ch) => ch + ch).join('') : s.slice(0, 6)).toUpperCase() + 'FF';
};

export function groupsTo3MF(meshGroups, options = {}) {
  const { groups: scaled, totalTris, sizeMm } = collectScaledGroups(meshGroups, options);

  const baseMatsXml = scaled
    .map((g, i) => `      <base name="${escXml(g.name || `Colour ${i + 1}`)}" displaycolor="${normHex(g.color)}" />`)
    .join('\n');

  const objectsXml = [];
  const itemsXml = [];

  scaled.forEach((g, idx) => {
    const objId = idx + 2;
    const vertMap = new Map();
    const verts = [];
    const tris = [];
    const addVert = (x, y, z) => {
      const kx = Math.round(x * 1e4), ky = Math.round(y * 1e4), kz = Math.round(z * 1e4);
      const key = `${kx},${ky},${kz}`;
      let id = vertMap.get(key);
      if (id === undefined) {
        id = verts.length;
        vertMap.set(key, id);
        verts.push(`          <vertex x="${x.toFixed(4)}" y="${y.toFixed(4)}" z="${z.toFixed(4)}" />`);
      }
      return id;
    };
    for (const v of g.tris) {
      const i0 = addVert(v[3], v[4], v[5]);
      const i1 = addVert(v[6], v[7], v[8]);
      const i2 = addVert(v[9], v[10], v[11]);
      if (i0 !== i1 && i1 !== i2 && i2 !== i0) {
        tris.push(`          <triangle v1="${i0}" v2="${i1}" v3="${i2}" pid="1" p1="${idx}" />`);
      }
    }
    objectsXml.push(
      `    <object id="${objId}" name="${escXml(g.name)}" type="model" pid="1" pindex="${idx}">\n` +
        `      <mesh>\n` +
        `        <vertices>\n${verts.join('\n')}\n        </vertices>\n` +
        `        <triangles>\n${tris.join('\n')}\n        </triangles>\n` +
        `      </mesh>\n` +
        `    </object>`,
    );
    itemsXml.push(`    <item objectid="${objId}" />`);
  });

  const modelXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n` +
    `  <metadata name="Title">${escXml(options.label || 'Shapes that fit')}</metadata>\n` +
    `  <metadata name="Application">Shapes that fit PWA</metadata>\n` +
    `  <resources>\n` +
    `    <basematerials id="1">\n${baseMatsXml}\n    </basematerials>\n` +
    `${objectsXml.join('\n')}\n` +
    `  </resources>\n` +
    `  <build>\n${itemsXml.join('\n')}\n  </build>\n` +
    `</model>\n`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n` +
    `  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />\n` +
    `  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />\n` +
    `</Types>\n`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
    `  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />\n` +
    `</Relationships>\n`;

  const buffer = makeZip([
    ['[Content_Types].xml', contentTypesXml],
    ['_rels/.rels', relsXml],
    ['3D/3dmodel.model', modelXml],
  ]);

  return { buffer, triangles: totalTris, sizeMm, colours: scaled.length };
}

// =========================================================================
// Watertight 3D-printable thickened TPMS solid (Gyroid, Schwarz P, Schwarz D)
// =========================================================================
export function solidTPMSGeometry(kind, n, cutPct = 0) {
  const spec = TPMS_FN[kind] || TPMS_FN.gyroid;
  const f = spec.f;
  const thickness = spec.thickness;
  const L = n * 2 * Math.PI;
  const Lz = Math.max(L * 0.05, L * (1 - cutPct / 100));
  const N = Math.min(44, Math.max(20, Math.round(18 * n)));
  const h = L / N;
  const Nz = Math.max(4, Math.ceil(Lz / h));
  const pad = 1;
  const nx = N + 2 * pad;
  const ny = N + 2 * pad;
  const nz = Nz + 2 * pad;

  const eps = h * 0.02;
  const evalField = (x, y, z) => {
    const sheet = Math.abs(f(x, y, z)) - thickness;
    const box = Math.max(eps - x, x - (L - eps), eps - y, y - (L - eps), eps - z, z - (Lz - eps));
    return Math.max(sheet, box);
  };

  const strideY = nz + 1;
  const strideX = (ny + 1) * strideY;
  const val = new Float32Array((nx + 1) * strideX);

  for (let i = 0; i <= nx; i++) {
    const x = (i - pad) * h;
    for (let j = 0; j <= ny; j++) {
      const y = (j - pad) * h;
      const base = i * strideX + j * strideY;
      for (let k = 0; k <= nz; k++) {
        const z = (k - pad) * h;
        let v = evalField(x, y, z);
        if (Math.abs(v) < 1e-6) v = 1e-6;
        val[base + k] = v;
      }
    }
  }

  const C8 = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const TT = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];

  const verts = [];
  const triNorm = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  const emit = (a, b, c, flip) => {
    if (flip) verts.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    else verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushTri = (a, b, c, outDir) => {
    const nrm = triNorm(a, b, c);
    emit(a, b, c, nrm[0] * outDir[0] + nrm[1] * outDir[1] + nrm[2] * outDir[2] < 0);
  };

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let k = 0; k < nz; k++) {
        const c = C8.map((o) => [(i + o[0] - pad) * h, (j + o[1] - pad) * h, (k + o[2] - pad) * h]);
        const w = C8.map((o) => val[(i + o[0]) * strideX + (j + o[1]) * strideY + (k + o[2])]);
        let hasPos = false, hasNeg = false;
        for (let m = 0; m < 8; m++) {
          if (w[m] > 0) hasPos = true;
          else hasNeg = true;
        }
        if (!hasPos || !hasNeg) continue;

        for (const tet of TT) {
          const inside = [], outside = [];
          for (const idx of tet) {
            if (w[idx] <= 0) inside.push(idx);
            else outside.push(idx);
          }
          if (!inside.length || !outside.length) continue;

          const inC = [0, 0, 0], outC = [0, 0, 0];
          for (const id of inside) {
            inC[0] += c[id][0] / inside.length;
            inC[1] += c[id][1] / inside.length;
            inC[2] += c[id][2] / inside.length;
          }
          for (const id of outside) {
            outC[0] += c[id][0] / outside.length;
            outC[1] += c[id][1] / outside.length;
            outC[2] += c[id][2] / outside.length;
          }
          const outDir = [outC[0] - inC[0], outC[1] - inC[1], outC[2] - inC[2]];
          const interp = (p, q) => {
            const t = w[p] / (w[p] - w[q]);
            return [
              c[p][0] + (c[q][0] - c[p][0]) * t,
              c[p][1] + (c[q][1] - c[p][1]) * t,
              c[p][2] + (c[q][2] - c[p][2]) * t,
            ];
          };

          if (inside.length === 1) {
            pushTri(interp(inside[0], outside[0]), interp(inside[0], outside[1]), interp(inside[0], outside[2]), outDir);
          } else if (outside.length === 1) {
            pushTri(interp(inside[0], outside[0]), interp(inside[1], outside[0]), interp(inside[2], outside[0]), outDir);
          } else {
            const p00 = interp(inside[0], outside[0]);
            const p01 = interp(inside[0], outside[1]);
            const p11 = interp(inside[1], outside[1]);
            const p10 = interp(inside[1], outside[0]);
            const n1 = triNorm(p00, p01, p11);
            const n2 = triNorm(p00, p11, p10);
            const flip = (n1[0] + n2[0]) * outDir[0] + (n1[1] + n2[1]) * outDir[1] + (n1[2] + n2[2]) * outDir[2] < 0;
            emit(p00, p01, p11, flip);
            emit(p00, p11, p10, flip);
          }
        }
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return geom;
}

export const solidGyroidGeometry = (n, cutPct = 0) => solidTPMSGeometry('gyroid', n, cutPct);

export function downloadBinary(buffer, filename, mime = 'application/octet-stream') {
  const blob = new Blob([buffer], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export const downloadSTL = (buffer, filename) => downloadBinary(buffer, filename, 'model/stl');
export const download3MF = (buffer, filename) => downloadBinary(buffer, filename, 'model/3mf');
