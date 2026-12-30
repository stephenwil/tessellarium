import '@fontsource/familjen-grotesk/400.css';
import '@fontsource/familjen-grotesk/500.css';
import '@fontsource/familjen-grotesk/700.css';
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';

registerSW({ immediate: true });

// Inject compact layout styles specific to the wallpaper studio
const style = document.createElement('style');
style.textContent = `
#wpApp{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr)}
.topbar{background:#12183d;color:#fff;padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid #2d3875}
.topbar a{color:#ffd98a;font-weight:700;text-decoration:none}
.topbar a:hover{text-decoration:underline}
#wpMain{display:grid;grid-template-columns:256px minmax(0,1fr) 310px;min-height:0}
#wpNav{overflow-y:auto;padding:16px 12px 24px;display:grid;gap:10px;align-content:start}
#wpGroups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#wpGroups button{min-height:46px;padding:6px 8px;display:grid;text-align:left;gap:1px}
#wpGroups button b{font-size:16px}
#wpGroups button small{font-size:12px;opacity:.75;font-weight:400}
#wpStage{position:relative;background:#1b2354;overflow:hidden}
#wpCanvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}
.dotbtn{width:38px;min-height:38px;padding:0;border-radius:999px;border:2.5px solid var(--line)}
.dotbtn[aria-pressed=true]{outline:3px solid var(--ink);outline-offset:2px}
@media(max-width:980px){
  #wpApp{height:auto}
  #wpMain{grid-template-columns:minmax(0,1fr)}
  #wpNav{overflow:visible;padding:12px 16px 6px}
  #wpGroups{display:flex;overflow-x:auto;padding-bottom:6px}
  #wpGroups button{flex:none;min-width:78px}
  #wpStage{height:min(58vh,520px)}
}
`;
document.head.appendChild(style);

const $ = (id) => document.getElementById(id);
const H = Math.sqrt(3) / 2;

// Lattice bases [u, v] in unit scale
const LAT = {
  oblique: [[1, 0], [0.28, 0.92]],
  rect: [[1, 0], [0, 0.78]],
  square: [[1, 0], [0, 1]],
  hex: [[1, 0], [-0.5, H]],
};

// All 17 wallpaper groups: exact fractional-coordinate operations [x, y] -> [x', y']
const p3Ops = (x, y) => [[x, y], [-y, x - y], [y - x, -x]];
const p4Ops = (x, y) => [[x, y], [-y, x], [-x, -y], [y, -x]];
const p6Ops = (x, y) => [...p3Ops(x, y), ...p3Ops(-x, -y)];

const GROUPS = [
  { id: 'p1', orb: 'o', lat: 'oblique', desc: 'Pure translation — no rotations, no mirrors, no glides. Every motif faces the exact same way.', seen: 'Simple repeating grids, Escher slide tiles', ops: (x, y) => [[x, y]] },
  { id: 'p2', orb: '2222', lat: 'oblique', desc: 'Half-turns (180°) at four distinct centres per cell, with no mirror lines.', seen: 'Woven fabrics, parquet flooring', ops: (x, y) => [[x, y], [-x, -y]] },
  { id: 'pm', orb: '**', lat: 'rect', desc: 'Parallel mirror lines running one way, with no rotations.', seen: 'Striped wallpaper, corrugated patterns', ops: (x, y) => [[x, y], [-x, y]] },
  { id: 'pg', orb: '××', lat: 'rect', desc: 'Glide reflections only — each copy flips and slides half a step forward, like footprints.', seen: 'Footsteps in sand, herringbone weave', ops: (x, y) => [[x, y], [-x, y + 0.5]] },
  { id: 'cm', orb: '*×', lat: 'rect', desc: 'Alternating mirror lines and glide reflections on a staggered (rhombic) grid.', seen: 'Scallop roof tiles, brick-staggered motifs', ops: (x, y) => [[x, y], [-x, y], [x + 0.5, y + 0.5], [-x + 0.5, y + 0.5]] },
  { id: 'pmm', orb: '*2222', lat: 'rect', desc: 'Perpendicular mirrors in both directions, meeting at 180° rotation centres.', seen: 'Rectangular tiles, tartan checks', ops: (x, y) => [[x, y], [-x, y], [x, -y], [-x, -y]] },
  { id: 'pmg', orb: '22*', lat: 'rect', desc: 'Mirrors in one direction, glide reflections in the other, and half-turns between them.', seen: 'Greek key friezes, decorative ironwork', ops: (x, y) => [[x, y], [-x, -y], [-x + 0.5, y], [x + 0.5, -y]] },
  { id: 'pgg', orb: '22×', lat: 'rect', desc: 'Perpendicular glide reflections with no true mirrors, plus 180° half-turns.', seen: 'Herringbone brickwork, woven baskets', ops: (x, y) => [[x, y], [-x, -y], [-x + 0.5, y + 0.5], [x + 0.5, -y + 0.5]] },
  { id: 'cmm', orb: '2*22', lat: 'rect', desc: 'Perpendicular mirrors on a staggered grid, creating extra half-turns off the mirror lines.', seen: 'Running-bond brickwork, diamond quilting', ops: (x, y) => [[x, y], [-x, y], [x, -y], [-x, -y], [x + 0.5, y + 0.5], [-x + 0.5, y + 0.5], [x + 0.5, -y + 0.5], [-x + 0.5, -y + 0.5]] },
  { id: 'p4', orb: '442', lat: 'square', desc: 'Quarter-turns (90°) and half-turns (180°), with no reflections — pure pinwheel swirl.', seen: 'Escher’s lizards, pinwheel tiles', ops: p4Ops },
  { id: 'p4m', orb: '*442', lat: 'square', desc: 'Full square symmetry: 90° rotations plus horizontal, vertical, and 45° diagonal mirrors.', seen: 'Chessboards, square ceramic mosaics', ops: (x, y) => [...p4Ops(x, y), ...p4Ops(y, x)] },
  { id: 'p4g', orb: '4*2', lat: 'square', desc: 'Quarter-turns combined with diagonal mirrors that never pass through the 4-fold centres.', seen: 'Cairo pentagonal street paving, Japanese kumiko', ops: (x, y) => [...p4Ops(x, y), ...p4Ops(y + 0.5, x + 0.5)] },
  { id: 'p3', orb: '333', lat: 'hex', desc: 'Three-fold (120°) rotations only, with no mirrors — chiral triangular swirls.', seen: 'Islamic star patterns, rotating triskelions', ops: p3Ops },
  { id: 'p3m1', orb: '*333', lat: 'hex', desc: 'Three-fold rotations with mirrors passing through every 3-fold centre.', seen: 'Triangular lattice grilles, Alhambra plasterwork', ops: (x, y) => [...p3Ops(x, y), ...p3Ops(y, x)] },
  { id: 'p31m', orb: '3*3', lat: 'hex', desc: 'Three-fold rotations with mirrors that miss some 3-fold centres, creating spinning hubs.', seen: 'Chinese lattice screens, Alhambra tilework', ops: (x, y) => [...p3Ops(x, y), ...p3Ops(-y, -x)] },
  { id: 'p6', orb: '632', lat: 'hex', desc: 'Six-fold (60°), three-fold, and two-fold rotations with no mirrors — spinning rosettes.', seen: 'Celtic spirals, chiral floral tilework', ops: p6Ops },
  { id: 'p6m', orb: '*632', lat: 'hex', desc: 'The richest symmetry possible in 2D: 60° rotations plus mirrors in six directions.', seen: 'Snowflakes, honeycomb, Alhambra star tiles', ops: (x, y) => [...p6Ops(x, y), ...p6Ops(y, x)] },
];

const PALETTE = ['#ff7a4d', '#7fd0f2', '#ffe2a0', '#ffffff', '#a58bff', '#4fc3a8'];
let activeId = 'p6m';
let brushColor = PALETTE[0];
let brushSize = 5;
let tileScale = 130;
let showGrid = true;
let strokes = [];
let redoStack = [];
let drawing = null;

const canvas = $('wpCanvas');
const ctx = canvas.getContext('2d');
let W = 0, Hh = 0;

const groupOf = (id) => GROUPS.find((g) => g.id === id) || GROUPS[0];

// Fractional <-> Screen conversion
function fracToScreen(fx, fy, lat, scale) {
  const [u, v] = LAT[lat];
  return [
    W / 2 + (fx * u[0] + fy * v[0]) * scale,
    Hh / 2 + (fx * u[1] + fy * v[1]) * scale,
  ];
}
function screenToFrac(sx, sy, lat, scale) {
  const [u, v] = LAT[lat];
  const dx = (sx - W / 2) / scale;
  const dy = (sy - Hh / 2) / scale;
  const det = u[0] * v[1] - u[1] * v[0];
  return [(dx * v[1] - dy * v[0]) / det, (u[0] * dy - u[1] * dx) / det];
}

function render() {
  if (!W || !Hh) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#1b2354';
  ctx.fillRect(0, 0, W, Hh);

  const g = groupOf(activeId);
  const [u, v] = LAT[g.lat];
  const rad = Math.ceil(Math.hypot(W, Hh) / tileScale) + 2;

  // Optional unit cell lattice overlay
  if (showGrid) {
    ctx.strokeStyle = 'rgba(127,208,242,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -rad; i <= rad; i++) {
      const a = fracToScreen(i, -rad, g.lat, tileScale);
      const b = fracToScreen(i, rad, g.lat, tileScale);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      const c = fracToScreen(-rad, i, g.lat, tileScale);
      const d = fracToScreen(rad, i, g.lat, tileScale);
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
    }
    ctx.stroke();

    // Highlight central unit cell
    const c0 = fracToScreen(0, 0, g.lat, tileScale);
    const c1 = fracToScreen(1, 0, g.lat, tileScale);
    const c2 = fracToScreen(1, 1, g.lat, tileScale);
    const c3 = fracToScreen(0, 1, g.lat, tileScale);
    ctx.strokeStyle = 'rgba(255,226,160,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(...c0);
    ctx.lineTo(...c1);
    ctx.lineTo(...c2);
    ctx.lineTo(...c3);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Compute integer cell offsets covering the viewport
  const pad = tileScale * 1.6;
  const cells = [];
  for (let i = -rad; i <= rad; i++) {
    for (let j = -rad; j <= rad; j++) {
      const [cx, cy] = fracToScreen(i + 0.5, j + 0.5, g.lat, tileScale);
      if (cx > -pad && cx < W + pad && cy > -pad && cy < Hh + pad) cells.push([i, j]);
    }
  }

  for (const st of strokes) {
    if (!st.pts.length) continue;
    // Transform stroke points through all point-group operations once
    const opCount = g.ops(0, 0).length;
    const branches = Array.from({ length: opCount }, () => []);
    for (const [fx, fy] of st.pts) {
      const out = g.ops(fx, fy);
      for (let k = 0; k < opCount; k++) branches[k].push(out[k]);
    }
    // Convert each branch to relative pixel offsets from cell origin (0,0)
    const pixBranches = branches.map((br) =>
      br.map(([fx, fy]) => [(fx * u[0] + fy * v[0]) * tileScale, (fx * u[1] + fy * v[1]) * tileScale]),
    );

    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.beginPath();
    for (const [ci, cj] of cells) {
      const ox = W / 2 + (ci * u[0] + cj * v[0]) * tileScale;
      const oy = Hh / 2 + (ci * u[1] + cj * v[1]) * tileScale;
      for (const br of pixBranches) {
        ctx.moveTo(ox + br[0][0], oy + br[0][1]);
        if (br.length === 1) {
          ctx.lineTo(ox + br[0][0] + 0.1, oy + br[0][1]);
        } else {
          for (let p = 1; p < br.length; p++) ctx.lineTo(ox + br[p][0], oy + br[p][1]);
        }
      }
    }
    ctx.stroke();
  }
}

function makeSurprise() {
  redoStack = [];
  const seed = Math.random() * 100;
  const rnd = (i) => {
    const x = Math.sin(seed + i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  strokes = [];
  const count = 3;
  for (let s = 0; s < count; s++) {
    const pts = [];
    const x0 = 0.08 + rnd(s * 7 + 1) * 0.4;
    const y0 = 0.08 + rnd(s * 7 + 2) * 0.4;
    const a0 = rnd(s * 7 + 3) * Math.PI * 2;
    const curv = (rnd(s * 7 + 4) - 0.5) * 3.5;
    const len = 0.25 + rnd(s * 7 + 5) * 0.35;
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const ang = a0 + curv * t;
      pts.push([x0 + Math.cos(ang) * len * t, y0 + Math.sin(ang) * len * t]);
    }
    strokes.push({ pts, color: PALETTE[s % PALETTE.length], width: 5 - s * 0.8 });
  }
  updateUI();
  render();
}

function updateUI() {
  const g = groupOf(activeId);
  $('wpMeta').textContent = `Orbifold ${g.orb} · ${g.lat} lattice · ${g.ops(0, 0).length} symmetries/cell`;
  $('wpTitle').textContent = g.id;
  $('wpDesc').textContent = g.desc;
  $('wpSeen').textContent = `Seen in: ${g.seen}.`;
  $('wpBrushO').textContent = `${brushSize} px`;
  $('wpScaleO').textContent = `${tileScale} px`;
  $('wpGrid').setAttribute('aria-pressed', showGrid);
  $('wpUndo').disabled = !strokes.length;
  $('wpRedo').disabled = !redoStack.length;
  document.querySelectorAll('#wpGroups button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === activeId));
  document.querySelectorAll('#wpColors button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === brushColor));
}

function resize() {
  const r = $('wpStage').getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = r.width;
  Hh = r.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(Hh * dpr);
  render();
}

// Build controls
$('wpGroups').innerHTML = GROUPS.map(
  (g) => `<button type="button" data-id="${g.id}"><b>${g.id}</b><small>${g.orb}</small></button>`,
).join('');
$('wpGroups').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  activeId = b.dataset.id;
  updateUI();
  render();
};

$('wpColors').innerHTML = PALETTE.map(
  (c, i) => `<button type="button" class="dotbtn" data-c="${c}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`,
).join('');
$('wpColors').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  brushColor = b.dataset.c;
  updateUI();
};

$('wpBrush').oninput = (e) => { brushSize = +e.target.value; updateUI(); };
$('wpScale').oninput = (e) => { tileScale = +e.target.value; updateUI(); render(); };
$('wpGrid').onclick = () => { showGrid = !showGrid; updateUI(); render(); };
$('wpSurprise').onclick = makeSurprise;
$('wpUndo').onclick = () => { if (!strokes.length) return; redoStack.push(strokes.pop()); updateUI(); render(); };
$('wpRedo').onclick = () => { if (!redoStack.length) return; strokes.push(redoStack.pop()); updateUI(); render(); };
$('wpClear').onclick = () => { strokes = []; redoStack = []; updateUI(); render(); };

$('wpPng').onclick = () => {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `wallpaper-${activeId}.png`;
  a.click();
};

$('wpSvg').onclick = () => {
  const g = groupOf(activeId);
  const [u, v] = LAT[g.lat];
  const rad = Math.ceil(Math.hypot(W, Hh) / tileScale) + 2;
  const pad = tileScale * 1.6;
  const cells = [];
  for (let i = -rad; i <= rad; i++) {
    for (let j = -rad; j <= rad; j++) {
      const [cx, cy] = fracToScreen(i + 0.5, j + 0.5, g.lat, tileScale);
      if (cx > -pad && cx < W + pad && cy > -pad && cy < Hh + pad) cells.push([i, j]);
    }
  }
  const paths = [];
  for (const st of strokes) {
    if (!st.pts.length) continue;
    const opCount = g.ops(0, 0).length;
    const branches = Array.from({ length: opCount }, () => []);
    for (const [fx, fy] of st.pts) {
      const out = g.ops(fx, fy);
      for (let k = 0; k < opCount; k++) branches[k].push(out[k]);
    }
    const pixBranches = branches.map((br) =>
      br.map(([fx, fy]) => [(fx * u[0] + fy * v[0]) * tileScale, (fx * u[1] + fy * v[1]) * tileScale]),
    );
    let d = '';
    for (const [ci, cj] of cells) {
      const ox = W / 2 + (ci * u[0] + cj * v[0]) * tileScale;
      const oy = Hh / 2 + (ci * u[1] + cj * v[1]) * tileScale;
      for (const br of pixBranches) {
        d += `M${(ox + br[0][0]).toFixed(1)} ${(oy + br[0][1]).toFixed(1)}`;
        for (let p = 1; p < br.length; p++) d += `L${(ox + br[p][0]).toFixed(1)} ${(oy + br[p][1]).toFixed(1)}`;
      }
    }
    paths.push(`<path d="${d}" fill="none" stroke="${st.color}" stroke-width="${st.width}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W)}" height="${Math.round(Hh)}" viewBox="0 0 ${Math.round(W)} ${Math.round(Hh)}"><rect width="100%" height="100%" fill="#1b2354"/>${paths.join('')}</svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `wallpaper-${activeId}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
};

// Pointer drawing
const ptOf = (e) => {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const [sx, sy] = ptOf(e);
  const g = groupOf(activeId);
  const [fx, fy] = screenToFrac(sx, sy, g.lat, tileScale);
  redoStack = [];
  drawing = { pts: [[fx, fy]], color: brushColor, width: brushSize };
  strokes.push(drawing);
  canvas.setPointerCapture(e.pointerId);
  updateUI();
  render();
});
canvas.addEventListener('pointermove', (e) => {
  if (!drawing) return;
  const [sx, sy] = ptOf(e);
  const g = groupOf(activeId);
  const [fx, fy] = screenToFrac(sx, sy, g.lat, tileScale);
  const last = drawing.pts.at(-1);
  if (Math.hypot(fx - last[0], fy - last[1]) * tileScale > 2.5) {
    drawing.pts.push([fx, fy]);
    render();
  }
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { drawing = null; });

new ResizeObserver(resize).observe($('wpStage'));
resize();
makeSurprise();
