import './styles/main.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { registerSW } from 'virtual:pwa-register';
import { PENT, PK, PM, PT, PD, pcorn, psolve, pap, pblock } from './lib/pentagons-core.js';
import {
  hatContinuum,
  quasicrystal3D,
  steelAtoms,
  steelPhaseInfo,
  dislocationAtoms,
  tpmsMeshData,
} from './lib/new-models.js';
import {
  ALLOYS,
  STRAIN_COLORS,
  alloyAtoms,
  nitinolAtoms,
  iceAtoms,
  icePolymorphInfo,
} from './lib/alloy-labs.js';
import { renderDiffraction } from './lib/diffraction.js';
import {
  meshesToBinarySTL,
  groupsTo3MF,
  buildPrintableFlatGroups,
  solidTPMSGeometry,
  downloadSTL,
  download3MF,
} from './lib/stl-export.js';
import { STORIES } from './lib/stories.js';

registerSW({ immediate: true });

const $ = (i) => document.getElementById(i);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let editing = false;
let X = { id: 'truncoct', o: {} };

// ---------- theme toggle (system / light / dark)
const THEME_KEY = 'shapes-that-fit-theme';
const THEMES = ['auto', 'light', 'dark'];
function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
  else root.removeAttribute('data-theme');
  const btn = $('theme');
  if (btn) btn.textContent = t === 'auto' ? 'Theme: Auto' : t === 'light' ? 'Theme: Light' : 'Theme: Dark';
}
let themeMode = 'auto';
try {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (THEMES.includes(savedTheme)) themeMode = savedTheme;
} catch {}
applyTheme(themeMode);
$('theme').onclick = () => {
  themeMode = THEMES[(THEMES.indexOf(themeMode) + 1) % THEMES.length];
  try {
    localStorage.setItem(THEME_KEY, themeMode);
  } catch {}
  applyTheme(themeMode);
};

// ---------- PWA install prompt
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  $('install').hidden = false;
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  $('install').hidden = true;
});
$('install').onclick = async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  $('install').hidden = true;
};

const save = () => {
  try {
    localStorage.setItem('shapes-that-fit', JSON.stringify({ S, X }));
  } catch {}
};

// ---------- isometries: [a,b,c,d,e,f] as in canvas transform
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const ap = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
const inv = (m) => {
  const d = m[0] * m[3] - m[1] * m[2];
  const a = m[3] / d;
  const b = -m[1] / d;
  const c = -m[2] / d;
  const e = m[0] / d;
  return [a, b, c, e, -(a * m[4] + c * m[5]), -(b * m[4] + e * m[5])];
};
const I = [1, 0, 0, 1, 0, 0];
const slide = (x, y) => (t) => [1, 0, 0, 1, x * t, y * t];
const turn = (x, y, deg) => (t) => {
  const a = (deg * t * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
};
const glide = (t) => [1 - 2 * t, 0, 0, 1, t, t];
const H = Math.sqrt(3) / 2;

// src: editable edges [from,to]; g: move that carries each to its partner; out: outline as [edge,moved,reversed]
const B = {
  bird: {
    name: 'Slide',
    how: 'Whatever you cut from the top is added at the bottom, and left goes to right. Every tile faces the same way.',
    c: [0.5, 0.5],
    n: 2,
    src: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]],
    g: [slide(0, 1), slide(1, 0)],
    inc: [1, 1],
    out: [[0, 0, 0], [1, 1, 0], [0, 1, 1], [1, 0, 1]],
    pts: [[[0.2, 0.17], [0.45, 0.2], [0.62, -0.1], [0.86, -0.13]], [[-0.17, 0.22], [0.12, 0.45], [0.1, 0.75]]],
    ink: [[[0.72, 0.1], [0.721, 0.1]]],
  },
  hex: {
    name: 'Hexagon slide',
    how: 'Three pairs of opposite sides, each a straight slide. It needs three colours to keep neighbours apart.',
    c: [0, 0],
    n: 3,
    src: [[[1, 0], [0.5, H]], [[0.5, H], [-0.5, H]], [[-0.5, H], [-1, 0]]],
    g: [slide(-1.5, -H), slide(0, -2 * H), slide(1.5, -H)],
    inc: [1, 2, 1],
    out: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 1], [1, 1, 1], [2, 1, 1]],
    pts: [[[1.08, 0.32], [0.7, 0.5]], [[0.22, 0.62], [-0.15, 1.08]], [[-0.55, 0.52], [-0.98, 0.36]]],
    ink: [],
  },
  turn: {
    name: 'Quarter turn',
    how: 'Each side swings 90° around a corner to make the next one. Four tiles meet at each pivot, as in Escher’s lizards and pinwheels.',
    c: [0.5, 0.5],
    n: 2,
    src: [[[0, 0], [1, 0]], [[1, 1], [1, 0]]],
    g: [turn(0, 0, 90), turn(1, 1, -90)],
    inc: [1, 1],
    out: [[0, 0, 0], [1, 0, 1], [1, 1, 0], [0, 1, 1]],
    pts: [[[0.25, -0.17], [0.5, 0.12], [0.78, 0.16]], [[1.2, 0.75], [0.88, 0.45]]],
    ink: [],
  },
  flip: {
    name: 'Flip and slide',
    how: 'The top is mirrored before it moves to the bottom, so alternate rows face opposite ways. This is a glide reflection.',
    c: [0.5, 0.5],
    n: 2,
    src: [[[0, 0], [1, 0]], [[0, 0], [0, 1]]],
    g: [glide, slide(1, 0)],
    inc: [1, 1],
    out: [[0, 0, 0], [1, 1, 0], [0, 1, 0], [1, 0, 1]],
    pts: [[[0.18, 0.14], [0.5, 0.1], [0.75, -0.16]], [[0.2, 0.3], [0.12, 0.55], [-0.14, 0.75]]],
    ink: [[[0.9, 0.2], [0.901, 0.2]]],
  },
  tri: {
    name: 'Triangle turn',
    how: 'One side swings 60° around a corner. The far side is cut in half, and one half spins 180° to make the other.',
    c: [0.5, H / 3],
    n: 2,
    src: [[[0, 0], [1, 0]], [[1, 0], [0.75, H / 2]]],
    g: [turn(0, 0, 60), turn(0.75, H / 2, 180)],
    inc: [1, 1],
    out: [[0, 0, 0], [1, 0, 0], [1, 1, 1], [0, 1, 1]],
    pts: [[[0.3, -0.13], [0.6, 0.1], [0.8, 0.09]], [[1.02, 0.18]]],
    ink: [],
  },
};

const pals = [
  ['#f2592a', '#1d2a5b', '#a9def0'],
  ['#0f7f86', '#fff1c9', '#e8475f'],
  ['#ffffff', '#111111', '#8f959e'],
  ['#ffc531', '#7a1f5c', '#f4a6c0'],
];
const copy = (o) => JSON.parse(JSON.stringify(o));
const fresh = () => ({
  base: 'bird',
  shapes: Object.fromEntries(Object.entries(B).map(([k, b]) => [k, { pts: copy(b.pts), ink: copy(b.ink) }])),
  smooth: true,
  zoom: 130,
  pal: 0,
});
let S = fresh();
let hist = [];
let fut = [];
let sel = [0, 0];
let pen = false;
let drag = null;
let anim = null;

const mark = () => {
  hist.push(copy(S));
  if (hist.length > 80) hist.shift();
  fut = [];
};
const cur = () => S.shapes[S.base];

function line(e) {
  const b = B[S.base];
  const [p, q] = b.src[e];
  const P = [p, ...cur().pts[e], q];
  if (!S.smooth) return P;
  const o = [p];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i - 1] || P[i];
    const c = P[i];
    const d = P[i + 1];
    const f = P[i + 2] || d;
    for (let k = 1; k <= 10; k++) {
      const t = k / 10;
      o.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * c[j] +
              (d[j] - a[j]) * t +
              (2 * a[j] - 5 * c[j] + 4 * d[j] - f[j]) * t * t +
              (3 * c[j] - a[j] - 3 * d[j] + f[j]) * t * t * t),
        ),
      );
    }
  }
  return o;
}

function outline(state) {
  const b = B[S.base];
  const L = b.src.map((s, e) => line(e));
  const o = [];
  for (const [e, m, r] of b.out) {
    let l = state && (m ? state.moved[e] : state.src[e]) === 0 ? b.src[e] : L[e];
    if (m) l = l.map((p) => ap(b.g[e](1), p));
    if (r) l = [...l].reverse();
    o.push(...l.slice(0, -1));
  }
  return o;
}

const areaOf = (P) =>
  Math.abs(
    P.reduce((s, p, i) => {
      const q = P[(i + 1) % P.length];
      return s + p[0] * q[1] - q[0] * p[1];
    }, 0) / 2,
  );

function crosses(P) {
  const n = P.length;
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (!i && j === n - 1) continue;
      const a = P[i];
      const b = P[i + 1];
      const c = P[j];
      const d = P[(j + 1) % n];
      if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true;
    }
  }
  return false;
}

const tc = $('tile');
const tx = tc.getContext('2d');
let W = 0;
let Hh = 0;
let copies = [];
let ck = '';

const view = () => {
  const c = B[S.base].c;
  const z = S.zoom;
  return [z, 0, 0, z, W / 2 - c[0] * z, Hh / 2 - c[1] * z];
};

function spread() {
  const key = [S.base, S.zoom, W, Hh].join();
  if (key === ck) return;
  ck = key;
  const b = B[S.base];
  const V = view();
  const pad = S.zoom * 1.8;
  const seen = new Set();
  const q = [[I, 0]];
  copies = [];
  const id = (m) => m.map((v) => Math.round(v * 50)).join();
  seen.add(id(I));
  const gs = b.g.flatMap((g, i) => [[g(1), b.inc[i]], [inv(g(1)), b.n - b.inc[i]]]);
  while (q.length && copies.length < 4000) {
    const [m, c] = q.shift();
    copies.push([m, c]);
    for (const [g, i] of gs) {
      const n = mul(m, g).map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
      const k = id(n);
      if (seen.has(k)) continue;
      const p = ap(V, ap(n, b.c));
      if (p[0] < -pad || p[1] < -pad || p[0] > W + pad || p[1] > Hh + pad) continue;
      seen.add(k);
      q.push([n, (c + i) % b.n]);
    }
  }
}

const path = (P) => {
  const p = new Path2D();
  P.forEach((v, i) => (i ? p.lineTo(...v) : p.moveTo(...v)));
  return p;
};
const contrast = (h) => {
  const n = parseInt(h.slice(1), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140 ? '#14183a' : '#ffffff';
};

function drawTile() {
  if (!W) return;
  spread();
  const d = devicePixelRatio || 1;
  const V = view();
  const z = S.zoom;
  const pal = pals[S.pal];
  const P = outline();
  const body = path(P);
  body.closePath();
  const at = (m) => tx.setTransform(...mul([d, 0, 0, d, 0, 0], mul(V, m)));
  tx.setTransform(1, 0, 0, 1, 0, 0);
  tx.fillStyle = pal[0];
  tx.fillRect(0, 0, tc.width, tc.height);
  tx.lineJoin = tx.lineCap = 'round';
  const strokes = cur().ink.map(path);
  for (const [m, c] of copies) {
    at(m);
    tx.fillStyle = tx.strokeStyle = pal[c];
    tx.lineWidth = 0.8 / z;
    tx.fill(body);
    tx.stroke(body);
  }
  for (const [m, c] of copies) {
    at(m);
    tx.strokeStyle = contrast(pal[c]);
    tx.lineWidth = 0.045;
    for (const s of strokes) tx.stroke(s);
  }
  at(I);
  if (anim) {
    tx.setTransform(d, 0, 0, d, 0, 0);
    tx.fillStyle = '#ffffffd9';
    tx.fillRect(0, 0, W, Hh);
    at(I);
    const b = B[S.base];
    const e = anim.e;
    const n = b.src.length;
    const Q = path(
      outline({
        src: b.src.map((s, i) => (i <= e ? 1 : 0)),
        moved: b.src.map((s, i) => (i < e || (anim.t >= 1 && i <= e) ? 1 : 0)),
      }),
    );
    Q.closePath();
    tx.fillStyle = '#1d2a5b';
    tx.fill(Q);
    if (e < n) {
      const l = path(line(e));
      l.closePath();
      at(b.g[e](anim.t));
      tx.fillStyle = '#f2592a';
      tx.fill(l);
      tx.strokeStyle = '#f2592a';
      tx.lineWidth = 3 / z;
      tx.stroke(l);
    }
    return;
  }
  for (const [c, w] of [['#fff', 7], ['#10142f', 3]]) {
    tx.strokeStyle = c;
    tx.lineWidth = w / z;
    tx.stroke(body);
  }
  if (!pen) {
    for (const h of handles()) {
      const on = h.e === sel[0] && h.i === sel[1];
      tx.beginPath();
      tx.arc(...h.p, (h.m ? 5 : on ? 10 : 8) / z, 0, 7);
      tx.fillStyle = on ? '#2f9fe0' : '#fff';
      tx.fill();
      tx.strokeStyle = '#10142f';
      tx.lineWidth = 2.5 / z;
      tx.stroke();
    }
  }
}

const handles = () =>
  cur().pts.flatMap((l, e) => l.flatMap((p, i) => [{ e, i, m: 0, p }, { e, i, m: 1, p: ap(B[S.base].g[e](1), p) }]));

function info() {
  const P = outline();
  const b = B[S.base];
  const base = areaOf(
    b.out.flatMap(([e, m, r]) => {
      let l = b.src[e];
      if (m) l = l.map((p) => ap(b.g[e](1), p));
      return [r ? l[1] : l[0]];
    }),
  );
  const bad = crosses(P);
  $('area').className = bad ? 'warn' : '';
  $('area').textContent = bad
    ? 'The outline crosses itself, so tiles overlap. Pull the points apart.'
    : `Tile area: ${Math.round((areaOf(P) / base) * 100)}% of the plain shape. Every cut is added back elsewhere.`;
  $('how').textContent = b.how;
  $('tip').textContent = pen
    ? 'Draw inside the outlined tile. Every copy gets the same marks.'
    : 'Drag a point, or press on the outline to add one.';
  document.querySelectorAll('#bases button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.k === S.base));
  document.querySelectorAll('#pals button').forEach((x, i) => x.setAttribute('aria-pressed', i === S.pal));
  $('mEdge').setAttribute('aria-pressed', !pen);
  $('mPen').setAttribute('aria-pressed', pen);
  $('curve').setAttribute('aria-pressed', S.smooth);
  $('zoom').value = S.zoom;
  $('undo').disabled = !hist.length;
  $('redo').disabled = !fut.length;
  $('del').disabled = $('next').disabled = pen || !cur().pts.flat().length;
  $('wipe').disabled = !cur().ink.length;
}

let queued = 0;
const up = () => {
  info();
  save();
  if (!queued) {
    queued = requestAnimationFrame(() => {
      queued = 0;
      drawTile();
    });
  }
};
const pos = (e, c) => {
  const r = c.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const segD = (p, a, b) => {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
  return dist(p, [a[0] + x * t, a[1] + y * t]);
};

function hit(s) {
  const p = ap(inv(view()), s);
  const z = S.zoom;
  const h = handles()
    .map((h) => ({ ...h, d: dist(h.p, p) * z }))
    .sort((a, b) => a.d - b.d)[0];
  if (h && h.d < 22) return h;
  let best = null;
  B[S.base].src.forEach((q, e) => {
    for (const m of [0, 1]) {
      const w = m ? ap(inv(B[S.base].g[e](1)), p) : p;
      const l = line(e);
      for (let i = 0; i < l.length - 1; i++) {
        const D = segD(w, l[i], l[i + 1]) * z;
        if (D < 16 && (!best || D < best.d)) best = { e, m, d: D, add: S.smooth ? Math.floor(i / 10) : i, w };
      }
    }
  });
  return best;
}

tc.addEventListener(
  'touchstart',
  (e) => {
    const t = e.touches[0];
    if (e.touches.length === 1 && (pen || hit(pos(t, tc)))) e.preventDefault();
  },
  { passive: false },
);
tc.addEventListener('pointerdown', (e) => {
  if (anim || e.button) return;
  const s = pos(e, tc);
  if (pen) {
    mark();
    cur().ink.push([ap(inv(view()), s)]);
    const l = cur().ink.at(-1);
    l.push([l[0][0] + 0.001, l[0][1]]);
    drag = { pen: 1 };
  } else {
    const h = hit(s);
    if (!h) return;
    mark();
    if (h.add !== undefined) {
      cur().pts[h.e].splice(h.add, 0, h.w);
      h.i = h.add;
    }
    sel = [h.e, h.i];
    drag = h;
  }
  tc.setPointerCapture(e.pointerId);
  up();
});
tc.addEventListener('pointermove', (e) => {
  const s = pos(e, tc);
  if (!drag) {
    if (e.pointerType === 'mouse') tc.style.cursor = pen ? 'crosshair' : hit(s) ? 'grab' : 'default';
    return;
  }
  let p = ap(inv(view()), s);
  if (drag.pen) {
    const l = cur().ink.at(-1);
    if (dist(l.at(-1), p) > 0.012) l.push(p);
  } else {
    if (drag.m) p = ap(inv(B[S.base].g[drag.e](1)), p);
    cur().pts[drag.e][drag.i] = p;
  }
  up();
});
for (const n of ['pointerup', 'pointercancel']) tc.addEventListener(n, () => { drag = null; });

const del = () => {
  const l = cur().pts[sel[0]];
  if (!l?.[sel[1]]) return;
  mark();
  l.splice(sel[1], 1);
  sel = [sel[0], Math.max(0, sel[1] - 1)];
  up();
};
const step = (a, b) => {
  if (!a.length) return;
  b.push(copy(S));
  S = a.pop();
  sel = [0, 0];
  up();
};

tc.addEventListener('keydown', (e) => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  const p = cur().pts[sel[0]]?.[sel[1]];
  if (k && p && !pen) {
    e.preventDefault();
    if (!e.repeat) mark();
    p[0] += k[0] * 0.02;
    p[1] += k[1] * 0.02;
    up();
  } else if (/^(Delete|Backspace)$/.test(e.key) && !pen) {
    e.preventDefault();
    del();
  }
});
addEventListener('keydown', (e) => {
  if (editing && (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) {
    e.preventDefault();
    e.shiftKey || /y/i.test(e.key) ? step(fut, hist) : step(hist, fut);
  }
});

$('bases').innerHTML = Object.entries(B)
  .map(([k, b]) => `<button type="button" data-k="${k}">${b.name}</button>`)
  .join('');
$('bases').onclick = (e) => {
  const k = e.target.dataset.k;
  if (k && k !== S.base) {
    mark();
    S.base = k;
    sel = [0, 0];
    anim = null;
    up();
  }
};
$('pals').innerHTML = pals
  .map(
    (p, i) =>
      `<button type="button" class="sw" data-i="${i}" aria-label="Colour set ${i + 1}">${p
        .map((c) => `<i style="background:${c}"></i>`)
        .join('')}</button>`,
  )
  .join('');
$('pals').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    mark();
    S.pal = +b.dataset.i;
    up();
  }
};
$('undo').onclick = () => step(hist, fut);
$('redo').onclick = () => step(fut, hist);
$('del').onclick = del;
$('next').onclick = () => {
  const a = cur().pts.flatMap((l, e) => l.map((p, i) => [e, i]));
  const i = a.findIndex((x) => x[0] === sel[0] && x[1] === sel[1]);
  sel = a[(i + 1) % a.length];
  up();
};
$('wipe').onclick = () => {
  mark();
  cur().ink = [];
  up();
};
$('plain').onclick = () => {
  mark();
  cur().pts = B[S.base].src.map(() => []);
  cur().ink = [];
  up();
};
$('curve').onclick = () => {
  mark();
  S.smooth = !S.smooth;
  up();
};
$('mEdge').onclick = () => {
  pen = false;
  up();
};
$('mPen').onclick = () => {
  pen = true;
  up();
};
$('zoom').oninput = (e) => {
  S.zoom = +e.target.value;
  up();
};
$('rand').onclick = () => {
  mark();
  cur().ink = [];
  for (let t = 0; t < 200; t++) {
    cur().pts = B[S.base].src.map(([a, b]) => {
      const n = 2 + ((Math.random() * 2) | 0);
      const x = b[0] - a[0];
      const y = b[1] - a[1];
      return Array.from({ length: n }, (_, i) => {
        const u = (i + 1) / (n + 1) + (Math.random() - 0.5) * 0.12;
        const v = (Math.random() - 0.5) * 0.5;
        return [a[0] + x * u - y * v, a[1] + y * u + x * v];
      });
    });
    if (!crosses(outline())) break;
  }
  up();
};
$('play').onclick = () => {
  const Tdur = 1500;
  const n = B[S.base].src.length;
  const t0 = performance.now();
  const me = (anim = { e: 0, t: 0 });
  const f = (now) => {
    if (anim !== me) return;
    const u = Math.max(0, now - t0) / Tdur;
    if (u >= n + 0.4) {
      anim = null;
      drawTile();
      return;
    }
    me.e = Math.min(n - 1, Math.floor(u));
    const v = Math.min(1, (u - me.e) * 1.35);
    me.t = still ? 1 : v * v * (3 - 2 * v);
    drawTile();
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

function buildTileSvg() {
  const P = outline().map((p) => [p[0] * 50, p[1] * 50]);
  const xs = P.map((p) => p[0]);
  const ys = P.map((p) => p[1]);
  const x = Math.min(...xs) - 1;
  const y = Math.min(...ys) - 1;
  const w = Math.max(...xs) + 1 - x;
  const h = Math.max(...ys) + 1 - y;
  const f = (v) => v.toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}mm" height="${f(h)}mm" viewBox="${[x, y, w, h]
    .map(f)
    .join(' ')}"><path d="M${P.map((p) => p.map(f).join(' ')).join('L')}Z" fill="none" stroke="#1b2354" stroke-width="0.4"/></svg>`;
}

$('copy').onclick = async () => {
  const s = buildTileSvg();
  let ok = true;
  try {
    await navigator.clipboard.writeText(s);
  } catch {
    ok = false;
  }
  $('copy').textContent = ok ? 'Copied SVG' : 'Use Download SVG instead';
  setTimeout(() => ($('copy').textContent = 'Copy SVG (50 mm)'), 2400);
};
$('dlSvg').onclick = () => {
  const blob = new Blob([buildTileSvg()], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `escher-tile-${S.base}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('dlEscherStl').onclick = () => {
  const t = slab(outline().map((p) => [p[0], -p[1]]), 0);
  const [g] = geo(t);
  const m = new THREE.Mesh(g);
  const res = meshesToBinarySTL([m], { targetSizeMm: 50, flatThicknessMm: 4, label: `escher-${S.base}` });
  g.dispose();
  downloadSTL(res.buffer, `escher-tile-${S.base}-50mm.stl`);
};

let busy = 0;
const later = (f) => {
  if (!busy) {
    busy = requestAnimationFrame(() => {
      busy = 0;
      f();
    });
  }
};

// ---------- vectors
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const unit = (a) => a.map((v) => v / len(a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mean = (P) => P.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / P.length);
const wind = (P, n) => {
  const c = mean(P);
  const x = unit(sub(P[0], c));
  const y = cross(n, x);
  return [...P].sort(
    (a, b) =>
      Math.atan2(dot(sub(a, c), y), dot(sub(a, c), x)) - Math.atan2(dot(sub(b, c), y), dot(sub(b, c), x)),
  );
};

// a piece: p centre, f faces (absolute points, outward winding), c colour number
const solid = (f, c, p) => ({ f, c, p: p || mean(f.flat()) });

function hull(V) {
  const F = [];
  const seen = new Set();
  const n = V.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        let m = cross(sub(V[j], V[i]), sub(V[k], V[i]));
        if (len(m) < 1e-6) continue;
        m = unit(m);
        const h = V.map((v) => dot(sub(v, V[i]), m));
        if (h.some((x) => x > 1e-5)) {
          if (h.some((x) => x < -1e-5)) continue;
          m = m.map((x) => -x);
        }
        const on = V.map((_, q) => q).filter((q) => Math.abs(h[q]) < 1e-5);
        const id = on.join();
        if (!seen.has(id)) {
          seen.add(id);
          F.push(wind(on.map((q) => V[q]), m));
        }
      }
    }
  }
  return F;
}

// cell of points closer to s than to any other seed
function cell(s, all) {
  const R = 3;
  const near = all
    .filter((q) => q !== s)
    .map((q) => ({ q, d: len(sub(q.p, s.p)) }))
    .filter((o) => o.d < 2 * R && o.d > 1e-7)
    .sort((a, b) => a.d - b.d);
  let F = hull([-R, R].flatMap((x) => [-R, R].flatMap((y) => [-R, R].map((z) => [x, y, z]))));
  for (const { q, d } of near) {
    const far = Math.max(...F.flat().map(len));
    if (d / 2 > far) break;
    const n = unit(sub(q.p, s.p));
    const h = d / 2;
    const cap = [];
    const G = [];
    for (const f of F) {
      const g = [];
      f.forEach((a, i) => {
        const b = f[(i + 1) % f.length];
        const x = dot(a, n) - h;
        const y = dot(b, n) - h;
        if (x <= 1e-9) g.push(a);
        if (x * y < 0 && Math.abs(x) > 1e-9 && Math.abs(y) > 1e-9) {
          const c = add(a, sub(b, a), x / (x - y));
          g.push(c);
          cap.push(c);
        } else if (Math.abs(x) <= 1e-9) cap.push(a);
      });
      if (g.length > 2) G.push(g);
    }
    const u = [];
    for (const c of cap) if (!u.some((v) => len(sub(v, c)) < 1e-7)) u.push(c);
    if (G.length < F.length || (u.length > 2 && F.flat().some((v) => dot(v, n) > h + 1e-9))) {
      if (u.length > 2) G.push(wind(u, n));
      F = G;
    }
  }
  return F.map((f) => f.map((v) => add(v, s.p)));
}

const rnd = (...k) => {
  let h = 2166136261;
  for (const c of k) h = Math.imul(h ^ (c + 1000), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// fill space from a lattice of seeds, optionally knocked out of place
function cells(L, n, mess) {
  const ex = 2;
  const A = [];
  const flat = L.flat;
  const m = L.round ? 2 * n + 3 : n + ex;
  for (let i = L.round ? -m : -ex; i < m; i++) {
    for (let j = L.round ? -m : -ex; j < m; j++) {
      for (let k = flat ? 0 : -ex; k < (flat ? 1 : n + ex); k++) {
        L.at.forEach((o, b) => {
          const q = [i + o[0], j + o[1], k + (o[2] || 0)];
          const p0 = L.v ? [0, 1, 2].map((x) => q[0] * L.v[0][x] + q[1] * L.v[1][x] + q[2] * L.v[2][x]) : q;
          const inside = L.round
            ? Math.hypot(p0[0], p0[1]) <= L.round(n) && (flat || (q[2] >= 0 && q[2] <= n - 1 + 1e-6))
            : q.every((v, x) => v >= -1e-6 && v <= n - 1 + 1e-6 + (flat && x < 2 ? 0.99 : 0));
          if (L.round && Math.hypot(p0[0], p0[1]) > L.round(n) + 2.5) return;
          const g = (((L.amp || 0.55) * mess) / 100) * 2;
          const p = p0.map((v, x) => (flat && x === 2 ? v : v + (rnd(i, j, k, b, x) - 0.5) * g));
          A.push({ p, p0, inside, c: L.col ? L.col(i, j, k, b) : b });
        });
      }
    }
  }
  const all = flat
    ? [...A, ...A.map((a) => ({ p: add(a.p, [0, 0, L.h || 0.5]) })), ...A.map((a) => ({ p: add(a.p, [0, 0, -(L.h || 0.5)]) }))]
    : A;
  return A.filter((a) => a.inside).map((a) =>
    solid(
      cell(a, all),
      mess > 25 && L.col0 !== 1
        ? Math.floor(rnd(Math.round(a.p0[0] * 8), Math.round(a.p0[1] * 8), Math.round(a.p0[2] * 8)) * 4)
        : a.c,
      a.p,
    ),
  );
}

// ---------- atoms
const FC = [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]];
const hc = Math.sqrt(8 / 3);
const mod = (a, n) => ((a % n) + n) % n;

function atoms(M, n) {
  const A = [];
  const e = 1e-6;
  if (M.hex) {
    for (let i = -2 * n - 2; i <= 2 * n + 2; i++) {
      for (let j = -2 * n - 2; j <= 2 * n + 2; j++) {
        for (let l = 0; l <= n; l++) {
          for (const o of M.hex) {
            const u = i + o[0];
            const v = j + o[1];
            const p = [u + v / 2, v * H, (l + o[2]) * M.ch];
            if (
              p[2] <= n * M.ch + e &&
              [30, 90, 150].every(
                (a) => Math.abs(p[0] * Math.cos((a * Math.PI) / 180) + p[1] * Math.sin((a * Math.PI) / 180)) <= n * H + e,
              )
            ) {
              A.push({ p, s: o[3] || 0 });
            }
          }
        }
      }
    }
  } else {
    for (let x = 0; x <= n; x++) {
      for (let y = 0; y <= n; y++) {
        for (let z = 0; z <= n; z++) {
          for (const o of M.at) {
            const p = [x + o[0], y + o[1], z + o[2]];
            if (p.every((v) => v <= n + e)) A.push({ p, s: o[3] || 0 });
          }
        }
      }
    }
  }
  if (M.bond && !M.nofill) {
    for (let i = A.length; i--; ) {
      if (!A.some((b, j) => j !== i && len(sub(b.p, A[i].p)) < M.r[0] * 2.02)) A.splice(i, 1);
    }
  }
  return A.map((a) => ({ ...a, r: M.r[a.s], c: a.s, l: M.lay ? mod(Math.round(M.lay(a.p)), M.rep) : 0 }));
}

// ---------- flat tiles as solid slabs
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

function nearest(A, n) {
  const c = mean(A.map((a) => a.p));
  return A.sort((a, b) => len(sub(a.p, c)) - len(sub(b.p, c))).slice(0, n);
}

function escher(n) {
  const b = B[S.base];
  const P = outline();
  const q = [[I, 0]];
  const seen = new Set();
  const o = [];
  const id = (m) => m.map((v) => Math.round(v * 50)).join();
  const R = [1.1, 2.1, 3.1, 4.3][n - 1] * (S.base === 'hex' ? 1.5 : S.base === 'tri' ? 0.8 : 1);
  const gs = b.g.flatMap((g, i) => [[g(1), b.inc[i]], [inv(g(1)), b.n - b.inc[i]]]);
  seen.add(id(I));
  while (q.length) {
    const [m, c] = q.shift();
    const t = slab(
      P.map((p) => {
        const v = ap(m, p);
        return [v[0], -v[1]];
      }),
      c,
    );
    const k = ap(m, b.c);
    t.p = [k[0], -k[1], 0];
    t.ink = cur().ink.map((l) =>
      l.map((p) => {
        const v = ap(m, p);
        return [v[0], -v[1]];
      }),
    );
    o.push(t);
    for (const [g, i] of gs) {
      const w = mul(m, g).map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
      const d = ap(w, b.c);
      if (!seen.has(id(w)) && dist(d, b.c) <= R) {
        seen.add(id(w));
        q.push([w, (c + i) % b.n]);
      }
    }
  }
  return o;
}

function penrose(n) {
  const g = (1 + Math.sqrt(5)) / 2;
  const mixp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const gen = [3, 4, 5, 5][n - 1];
  const R = g ** gen * 0.62;
  let T = [];
  for (let i = 0; i < 10; i++) {
    let b = [Math.cos(((2 * i - 1) * Math.PI) / 10) * R, Math.sin(((2 * i - 1) * Math.PI) / 10) * R];
    let c = [Math.cos(((2 * i + 1) * Math.PI) / 10) * R, Math.sin(((2 * i + 1) * Math.PI) / 10) * R];
    if (i % 2 === 0) [b, c] = [c, b];
    T.push([0, [0, 0], b, c]);
  }
  for (let k = 0; k < gen; k++) {
    T = T.flatMap(([t, a, b, c]) => {
      if (!t) {
        const p = mixp(a, b, 1 / g);
        return [[0, c, p, b], [1, p, c, a]];
      }
      const q = mixp(b, a, 1 / g);
      const r = mixp(b, c, 1 / g);
      return [[1, r, c, a], [1, q, r, b], [0, r, q, a]];
    });
  }
  const seen = new Set();
  const o = [];
  for (const [t, a, b, c] of T) {
    const d = [b[0] + c[0] - a[0], b[1] + c[1] - a[1]];
    const m = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    const id = m.map((v) => Math.round(v * 100)).join();
    if (seen.has(id)) continue;
    seen.add(id);
    o.push(slab([a, b, d, c], t ? 0 : 1));
  }
  const lim = [1.7, 3, 4.6, 6.3][n - 1];
  return o.filter((s) => Math.hypot(...s.p) < lim);
}

const SP = [
  [0, 0], [1, 0], [1.5, -H], [1.5 + H, 0.5 - H], [1.5 + H, 1.5 - H], [2.5 + H, 1.5 - H], [3 + H, 1.5],
  [3, 2], [3 - H, 1.5], [2.5 - H, 1.5 + H], [1.5 - H, 1.5 + H], [0.5 - H, 1.5 + H], [-H, 1.5], [0, 1],
];

function spectre(n) {
  const rot = (a) => {
    const r = (a * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [c, s, -s, c, 0, 0];
  };
  const mv = (x, y) => [1, 0, 0, 1, x, y];
  const N = ['Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Phi', 'Psi'];
  const rule = {
    Gamma: 'Pi Delta - Theta Sigma Xi Phi Gamma',
    Delta: 'Xi Delta Xi Phi Sigma Pi Phi Gamma',
    Theta: 'Psi Delta Pi Phi Sigma Pi Phi Gamma',
    Lambda: 'Psi Delta Xi Phi Sigma Pi Phi Gamma',
    Xi: 'Psi Delta Pi Phi Sigma Psi Phi Gamma',
    Pi: 'Psi Delta Xi Phi Sigma Psi Phi Gamma',
    Sigma: 'Xi Delta Xi Phi Sigma Pi Lambda Gamma',
    Phi: 'Psi Delta Psi Phi Sigma Pi Phi Gamma',
    Psi: 'Psi Delta Psi Phi Sigma Psi Phi Gamma',
  };
  let q = [3, 5, 7, 11].map((i) => SP[i]);
  let T = Object.fromEntries(N.map((k) => [k, [[I, 0]]]));
  T.Gamma = [[I, 1], [mul(mv(...SP[8]), rot(30)), 2]];
  for (let g = 0; g < 3; g++) {
    const t = [I];
    let a = 0;
    let r = I;
    let tq = q;
    for (const [d, f, to] of [[60, 3, 1], [0, 2, 0], [60, 3, 1], [60, 3, 1], [0, 2, 0], [60, 3, 1], [-120, 3, 3]]) {
      if (d) {
        a += d;
        r = rot(a);
        tq = q.map((p) => ap(r, p));
      }
      const e = ap(t.at(-1), q[f]);
      t.push(mul(mv(e[0] - tq[to][0], e[1] - tq[to][1]), r));
    }
    const M = t.map((m) => mul([-1, 0, 0, 1, 0, 0], m));
    const U = {};
    for (const k of N) U[k] = rule[k].split(' ').flatMap((s, i) => (s === '-' ? [] : T[s].map(([m, c]) => [mul(M[i], m), c])));
    q = [ap(M[6], q[2]), ap(M[5], q[1]), ap(M[3], q[2]), ap(M[0], q[1])];
    T = U;
  }
  return nearest(
    T.Delta.map(([m, c]) => {
      const s = slab(SP.map((p) => ap(m, p).map((v) => v * 0.5)), 0);
      s.c = c ? c : Math.round((Math.atan2(m[1], m[0]) * 3) / Math.PI + 9) % 3 === 0 ? 0 : 3;
      return s;
    }),
    [7, 30, 90, 220][n - 1],
  );
}

// ---------- solids
const phi = (1 + Math.sqrt(5)) / 2;
const pm = (a, b) => [1, -1].flatMap((s) => [1, -1].flatMap((t) => [[0, s * a, t * b], [s * a, t * b, 0], [t * b, 0, s * a]]));
const V = {
  tet: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  cube: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))),
  oct: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  ico: pm(1, phi),
};
V.dod = [...V.cube, ...pm(1 / phi, phi)];
const sized = (k, r, at = [0, 0, 0]) => hull(V[k]).map((f) => f.map((v) => add(at, unit(v), r)));

function around(k, n) {
  const F = hull(V[k]);
  const f = F[0];
  const a = f[0];
  const z = unit(sub(f[1], a));
  const e = len(sub(f[1], a));
  const mid = mean(f.slice(0, 2));
  let x = sub(mean(f), mid);
  x = unit(add(x, z, -dot(x, z)));
  const y = cross(z, x);
  const G = F.map((q) =>
    q.map((v) => {
      const d = sub(v, mid);
      return [dot(d, x) / e, dot(d, y) / e, dot(d, z) / e];
    }),
  );
  const c = mean(G.flat());
  const di = 2 * Math.atan2(c[1], c[0]);
  return Array.from({ length: n }, (_, i) => {
    const s = Math.sin(di * i);
    const o = Math.cos(di * i);
    return solid(G.map((q) => q.map((v) => [v[0] * o - v[1] * s, v[0] * s + v[1] * o, v[2]])), i);
  });
}

function octet(n) {
  const o = [];
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      for (let z = 0; z < n; z++) {
        for (const b of FC) {
          const c = [x + b[0], y + b[1], z + b[2]];
          if (c.every((v) => v <= n - 1 + 1e-6)) o.push(solid(hull(V.oct).map((f) => f.map((v) => add(c, v, 0.5))), 0, c));
        }
      }
    }
  }
  for (let i = 0; i < 2 * n - 2 || i < 1; i++) {
    for (let j = 0; j < 2 * n - 2 || j < 1; j++) {
      for (let k = 0; k < 2 * n - 2 || k < 1; k++) {
        const c = [i, j, k].map((v) => (v + 0.5) / 2);
        const s = (i + j + k) % 2 ? -1 : 1;
        o.push(
          solid(
            hull(V.tet).map((f) => f.map((v) => add(c, v, 0.25 * s)).slice()[s < 0 ? 'reverse' : 'slice']()),
            1 + ((i + j + k) % 2),
            c,
          ),
        );
      }
    }
  }
  return o;
}

const hx = [[1, 0, 0], [0.5, H, 0], [0, 0, 1]];
const pal = { mix: ['#ff7a4d', '#7fd0f2', '#ffe2a0', '#f7f8ff'] };
const D3 = [...FC, ...FC.map((p) => p.map((v) => v + 0.25))];
const sn = Math.sqrt(2 + Math.sqrt(3));
const sq = [60, 150, 240, 330].map((a) => [
  (Math.cos((a * Math.PI) / 180) * Math.SQRT1_2) / sn + 0.5,
  (Math.sin((a * Math.PI) / 180) * Math.SQRT1_2) / sn + 0.5,
]);
const all = 'Fills space with no gaps';

const LIB = {
  Shapes: {
    cube: { n: 'Cube', k: 'Regular', f: all, t: 'The only one of the five regular solids that fills space by itself. Turn up the irregularity to see what happens when the centres drift: each cell takes the space nearest to it, and still nothing is left over.', s: 'Pallets, salt grains, voxels', L: { at: [[0, 0, 0]], col: (i, j, k) => mod(i + j + k, 2) }, N: 3 },
    hexp: { n: 'Hexagonal prism', k: 'Semi-regular', f: all, t: 'Hexagons enclose the most area for the least wall of any equal-area tiling, a fact only proved by Thomas Hales in 1999.', s: 'Honeycomb, basalt columns, lightweight panels', L: { at: [[0, 0, 0]], v: hx, round: (n) => n - 0.9, col: (i, j) => mod(i - j, 3) }, N: 3 },
    trip: { n: 'Triangular prism', k: 'Semi-regular', f: all, t: 'Six triangles meet around every upright edge. Triangles cannot be pushed out of shape without bending a side, which is why builders like them.', s: 'Trusses, roof frames', L: { at: [[1 / 3, 1 / 3, 0], [2 / 3, 2 / 3, 0]], v: hx, round: (n) => n - 0.35, col: (i, j, k, b) => b }, N: 2 },
    truncoct: { n: 'Truncated octahedron', k: 'Semi-regular', f: all, t: 'Eight hexagons and six squares. Lord Kelvin proposed a slightly curved version in 1887 as the best way to split space into equal bubbles, and it held the record for over a century.', s: 'Cells around atoms in iron, foam models', L: { at: [[0, 0, 0], [0.5, 0.5, 0.5]] }, N: 3 },
    rhomb: { n: 'Rhombic dodecahedron', k: 'Semi-regular', f: all, t: 'Twelve identical diamond faces. Squash a pile of stacked cannonballs evenly and each ball turns into this shape.', s: 'Garnet crystals, the closed ends of honeycomb cells', L: { at: FC }, N: 3 },
    triakis: { n: 'Diamond’s cell', k: 'Irregular faces', f: all, t: 'The space belonging to each atom in a diamond, called a triakis truncated tetrahedron. Four big hexagons face the bonded neighbours, and slim triangles fill the corners between.', s: 'The space around each carbon atom in diamond', L: { at: D3, col: (i, j, k, b) => b >> 2, amp: 0.3 }, N: 2 },
    octet: { n: 'Tetrahedra + octahedra', k: 'Regular pair', f: all, t: 'Neither shape fills space alone, but together they do, with two tetrahedra for each octahedron. The edges form a rigid frame of triangles, so it is strong for its weight.', s: 'Space-frame roofs, octet-truss metamaterials', make: octet, N: 3, spr: 30 },
    five: { n: 'The five regular solids', k: 'Regular', f: 'Only five exist', t: 'Every face is the same regular polygon and every corner matches. Of these, only the cube fills space on its own.', s: 'Dice, viruses, some crystals', make: () => ['tet', 'cube', 'oct', 'dod', 'ico'].map((k, i) => { const a = ((90 + i * 72) * Math.PI) / 180; return solid(sized(k, 1, [Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0]), i % 4, [Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0]); }), one: 1 },
    tetgap: { n: 'Five tetrahedra', k: 'Regular, does not fit', f: 'Leaves a gap of about 7.4°', t: 'Aristotle said regular tetrahedra fill space. They nearly do: five fit round an edge with a sliver left over. It took well over a thousand years for the mistake to be widely noticed.', s: 'Some metallic glasses, where near misses stop crystals forming', col: ['#ff7a4d', '#7fd0f2', '#ffe2a0', '#b78bff', '#f7f8ff'], make: () => around('tet', 5), one: 1 },
    dodgap: { n: 'Three dodecahedra', k: 'Regular, does not fit', f: 'Leaves a gap of about 10.3°', t: 'Twelve pentagons make a beautiful solid, but three round an edge fall just short of a full turn. It is the 3D version of why regular pentagons cannot tile a floor.', s: 'Pyrite, which grows a close but slightly irregular version', make: () => around('dod', 3), one: 1 },
  },
  Materials: {
    copper: { n: 'Copper', k: 'Face-centred cubic metal', t: 'Flat, tightly packed layers repeat A, B, C. They slide over each other in many directions, so copper is soft and easy to draw into wire. Gold, silver and aluminium share the pattern.', s: 'Wire, pipes, coins', M: { at: FC, r: [Math.SQRT2 / 4], lay: (p) => p[0] + p[1] + p[2], rep: 3 }, col: ['#d9764a'], nrm: [1, 1, 1], N: 2 },
    iron: { n: 'Iron', k: 'Body-centred cubic metal', t: 'A cube with an extra atom in the middle at room temperature. Above about 912 °C it switches to copper’s pattern, which dissolves far more carbon. Cooling it fast traps that carbon, and that is how steel is hardened.', s: 'Steel, engines, bridges', M: { at: [[0, 0, 0], [0.5, 0.5, 0.5]], r: [Math.sqrt(3) / 4], lay: (p) => p[2] * 2, rep: 2 }, col: ['#a9b2c4'], nrm: [1, 1, 0], N: 2 },
    mag: { n: 'Magnesium', k: 'Hexagonal close-packed metal', t: 'The same tight layers as copper, but they repeat A, B, A, B. There are fewer easy directions to slide, so it is harder to bend cold. Zinc and titanium are similar.', s: 'Laptop cases, aircraft parts', M: { hex: [[0, 0, 0], [1 / 3, 1 / 3, 0.5]], ch: hc, r: [0.5], lay: (p) => (p[2] / hc) * 2, rep: 2, vol: H * hc, per: 2 }, col: ['#cfd6da'], nrm: [0, 0, 1], N: 2 },
    polon: { n: 'Polonium', k: 'Simple cubic metal', t: 'Atoms stacked straight on top of each other. It wastes so much space that polonium is the only element to use it in everyday conditions.', s: 'Traces in uranium ore', M: { at: [[0, 0, 0]], r: [0.5], lay: (p) => p[2], rep: 1 }, col: ['#9fb0a8'], nrm: [0, 0, 1], N: 3 },
    diamond: { n: 'Diamond', k: 'Carbon, bonded in 3D', t: 'Each atom bonds to only four others. The structure is very open, but the bonds are strong and lock together in every direction. Silicon chips use the same pattern.', s: 'Cutting tools, jewellery, silicon chips', M: { at: D3, r: [Math.sqrt(3) / 8], lay: (p) => Math.floor(p[0] + p[1] + p[2] + 0.01), rep: 3, bond: 1 }, col: ['#a5dcf5'], nrm: [1, 1, 1], N: 2, size: 50 },
    graphite: { n: 'Graphite', k: 'Carbon, bonded in sheets', f: 'Flat sheets, widely spaced', t: 'The same element as diamond. Here the atoms form flat hexagon sheets with only weak attraction between them, so layers rub off on paper. A single sheet is graphene.', s: 'Pencils, battery electrodes', M: { hex: [[0, 0, 0], [1 / 3, 1 / 3, 0], [0, 0, 0.5], [2 / 3, 2 / 3, 0.5]], ch: 2.727, r: [0.2887], lay: (p) => (p[2] / 2.727) * 2, rep: 2, bond: 1, nofill: 1 }, col: ['#8a93ad'], nrm: [0, 0, 1], N: 2, size: 55 },
    salt: { n: 'Table salt', k: 'Ionic crystal', f: 'Two interlocked patterns', t: 'Large chlorine and small sodium ions alternate in every direction, so opposite charges always touch. Each sits among six of the other kind, and the grains grow as cubes.', s: 'Your kitchen', M: { at: [...FC, ...FC.map((p) => [p[0] + 0.5, p[1], p[2], 1]), ...FC.map((p) => [p[0] - 0.5, p[1], p[2], 1])].filter((p) => p[0] >= 0 && p[0] < 1), r: [0.321, 0.181], nofill: 1, cross: 1 }, col: ['#8fe0a8', '#b78bff'], nrm: [0, 0, 1], N: 2 },
    perov: { n: 'Perovskite', k: 'Strontium titanate', f: 'Three elements in one cube', t: 'Strontium at the corners, titanium in the centre and oxygen on each face. Swap the elements and the same frame gives solar cells, sensors and superconductors.', s: 'Electronics, experimental solar cells', M: { at: [[0, 0, 0], [0.5, 0.5, 0.5, 1], [0.5, 0.5, 0, 2], [0.5, 0, 0.5, 2], [0, 0.5, 0.5, 2]], r: [0.369, 0.155, 0.36], nofill: 1, cross: 1 }, col: ['#7fd0f2', '#ffe2a0', '#ff6a55'], nrm: [0, 0, 1], N: 2, size: 60 },
    grains: { n: 'Metal grains', k: 'Irregular', f: 'Many crystals, no gaps', t: 'Most metal is a patchwork of small crystals, each with its pattern tilted a different way. Smaller grains usually make it stronger, because the boundaries block the slipping that lets metal bend.', s: 'Galvanised lamp posts, etched brass', L: { at: [[0, 0, 0]], col: (i, j, k) => mod(i + j + k, 4), amp: 0.6 }, N: 4, mess: 85, col: ['#c9a56b', '#9da9b8', '#d9764a', '#e8ebf0'], fin: 'metal' },
    foam: { n: 'Weaire–Phelan foam', k: 'Two irregular cells', f: 'Beat Kelvin by about 0.3%', t: 'In 1993 Denis Weaire and Robert Phelan found that mixing a 12-sided and a 14-sided cell needs slightly less wall than Kelvin’s single shape. This is a flat-faced approximation of their bubbles.', s: 'Beijing’s Water Cube, gas hydrates under the sea', L: { at: [[0, 0, 0], [0.5, 0.5, 0.5], [0.25, 0.5, 0], [0.75, 0.5, 0], [0, 0.25, 0.5], [0, 0.75, 0.5], [0.5, 0, 0.25], [0.5, 0, 0.75]], col: (i, j, k, b) => (b < 2 ? 0 : b < 4 ? 1 : b < 6 ? 2 : 3), amp: 0.25 }, N: 2, fin: 'glass' },
    gyroid: { n: 'Gyroid', k: 'Curved, no straight lines', f: 'Splits space into two mazes', t: 'One endless surface with a separate maze of tunnels on each side, shown in two colours. The two never meet. Alan Schoen described it in 1970, and living things got there first.', s: 'Butterfly wing scales, 3D-print infill', gy: 'gyroid', N: 2 },
    schwarzp: { n: 'Schwarz P', k: 'Triply periodic minimal surface', f: 'Primitive cubic tunnels', t: 'Discovered by Hermann Schwarz in 1865. Every point curves equally in opposite directions, like a soap film stretched across an endless cubic scaffold.', s: 'Sea urchin skeletons, lightweight heat exchangers', gy: 'schwarzp', N: 2 },
    schwarzd: { n: 'Schwarz D', k: 'Triply periodic minimal surface', f: 'Diamond-lattice labyrinths', t: 'A second minimal surface from Hermann Schwarz whose two intertwined tunnel networks follow the exact geometry of diamond bonds.', s: 'Beetle scales, bone-scaffold 3D prints', gy: 'schwarzd', N: 2 },
    steel: { n: 'Steel (BCC ↔ FCC)', k: 'Phase-changing iron + carbon', f: 'Heat opens room for carbon; quench traps it', t: 'Slide the temperature past 912 °C to watch iron stretch from BCC into FCC austenite so carbon dissolves in. Click Quench to trap the carbon in strained, hard martensite.', s: 'Blades, springs, structural steel', make: (n) => steelAtoms(n, opt().temp ?? 20, !!opt().quenched), col: ['#a9b2c4', '#ff6a55'], nrm: [0, 0, 1], N: 2, atoms: 1, size: 88, fin: 'metal', custom: 'steel' },
    alloy: { n: 'Alloy mixer (Brass, Bronze, 304)', k: 'Substitutional metal alloy lab', f: 'Mixing elements strains or switches the crystal', t: 'Swap atoms in a real metal crystal. Watch zinc tip copper from FCC into BCC β-brass, see oversized tin atoms strain bronze, or add 8% nickel to stabilise non-magnetic 304 stainless steel.', s: 'Musical instruments, marine bronze, kitchen sinks', make: (n) => alloyAtoms(n, opt().alloyKind || 'brass', opt().alloyPct ?? 30, !!opt().strain), col: ['#d9764a', '#9eb6d4', '#69c9b4'], nrm: [1, 1, 1], N: 2, atoms: 1, size: 92, fin: 'metal', custom: 'alloy' },
    nitinol: { n: 'Nitinol (shape memory)', k: 'NiTi martensite ↔ austenite', f: 'Bend it cold, heat it, and it snaps back', t: 'In cold martensite, Nitinol bends by flipping zigzag twin layers without breaking bonds. Heat it past its transformation point and every atom snaps straight back into cubic B2 austenite.', s: 'Medical stents, bendable glasses frames, spacecraft actuators', make: (n) => nitinolAtoms(n, !!opt().nitHot, opt().nitBend ?? 0), col: ['#8ea4d2', '#ff9b6a'], nrm: [0, 1, 0], N: 2, atoms: 1, size: 84, fin: 'metal', custom: 'nitinol' },
    dislocation: { n: 'Dislocation slip', k: 'Crystal defect in motion', f: 'Metals bend one ripple at a time', t: 'Instead of sliding an entire layer of atoms at once, an extra half-plane ripples across the crystal like a wrinkle in a rug. Pin it with a larger alloy atom to see why alloys are stronger.', s: 'Bending copper wire, work-hardened brass', make: (n) => dislocationAtoms(n, opt().glide ?? 25, !!opt().pinned), col: ['#d9764a', '#7fd0f2', '#ffe2a0'], nrm: [0, 1, 0], N: 2, atoms: 1, size: 90, fin: 'metal', custom: 'dislocation' },
    ice: { n: 'Water ice (Ih ↔ VII)', k: 'Hydrogen-bonded crystal polymorphs', f: 'Open cages float; extreme pressure threads two lattices', t: 'At atmospheric pressure water freezes into open hexagonal rings (Ice Ih), leaving empty channels so ice floats. Above 2 GPa it collapses into Ice VII — two independent diamond-like ice networks threaded through each other.', s: 'Snowflakes, glaciers, deep ocean exoplanets & diamond inclusions', make: (n) => iceAtoms(n, opt().icePress ?? 0), col: ['#7fd0f2', '#ff7a4d'], nrm: [0, 0, 1], N: 2, atoms: 1, bonds: 1, size: 75, fin: 'matte', custom: 'ice' },
  },
  Patterns: {
    escher: { n: 'Escher tile (yours)', k: 'Repeating, irregular tile', f: 'You design the shape', t: 'Start from a square, hexagon or triangle and bend a side. The matching side bends with it, so the copies always lock together.', s: 'M.C. Escher’s lizards, birds and fish', make: escher, flat: 1, N: 3 },
    hat: { n: 'Hat → Turtle continuum', k: 'Aperiodic monotile family (2022)', f: 'One shape morphs continuously, never repeating', t: 'David Smith’s 2022 “hat” belongs to a whole continuous family Tile(a, b). Drag the morph slider from Chevron through Hat to Turtle — every copy stays locked edge-to-edge without repeating.', s: 'Aperiodic puzzles, coasters and mathematical art', make: (n) => hatContinuum(n, (opt().morph ?? 36.6) / 100), col: ['#ff7a4d', '#7fd0f2', '#ffe2a0', '#f7f8ff', '#a58bff'], flat: 1, N: 3, custom: 'hat' },
    spectre: { n: 'Spectre', k: 'Never repeats', f: 'One tile, no repeating pattern', t: 'Found in 2023 by David Smith, Joseph Myers, Craig Kaplan and Chaim Goodman-Strauss. This single shape covers an endless floor without the pattern ever repeating, and without using mirror images.', s: 'Puzzles, quilts and bathroom floors since 2023', make: spectre, flat: 1, N: 3 },
    penrose: { n: 'Penrose rhombs', k: 'Never repeats', f: 'Five-fold order without repeats', t: 'Two diamonds that, under matching rules, never settle into a repeating pattern. In 1982 Dan Shechtman saw similar “forbidden” symmetry in a metal alloy: a quasicrystal, which won him the 2011 Nobel Prize in Chemistry.', s: 'Quasicrystals, paving at Oxford’s maths institute', make: penrose, flat: 1, N: 3 },
    quasicrystal: { n: '3D Quasicrystal', k: 'Ammann–Kramer rhombohedra', f: 'Icosahedral order in 3D, never repeats', t: 'The 3D cousin of Penrose tiles: fat (prolate) and skinny (oblate) golden rhombohedra fit face to face with forbidden five-fold icosahedral symmetry, as seen in Nobel-winning quasicrystal alloys.', s: 'Aluminium–manganese quasicrystals, non-stick coatings', make: quasicrystal3D, col: ['#ff7a4d', '#7fd0f2'], N: 3, spr: 12 },
    cairo: { n: 'Cairo pentagons', k: 'Repeating, irregular tile', f: 'Pentagons that do fit', t: 'Regular pentagons leave gaps, but squash them and they can tile. There are exactly 15 kinds of convex pentagon that do; amateur Marjorie Rice found four of them in the 1970s.', s: 'Street paving in Cairo', L: { at: sq, v: [[sn, 0, 0], [0, sn, 0], [0, 0, 1]], flat: 1, h: 0.35, amp: 0.7, col0: 0 }, flat: 1, N: 3 },
    mud: { n: 'Cracked ground', k: 'Irregular', f: 'Random, but still gap-free', t: 'Scatter points at random and give each the area nearest to it. The result, a Voronoi pattern, looks like nature because growth and cracking often spread from scattered centres. Slide irregularity down to get hexagons back.', s: 'Dried mud, giraffe coats, leaf cells', L: { at: [[0, 0, 0]], v: hx, round: (n) => n + 0.2, flat: 1, h: 0.35, col: (i, j) => mod(i - j, 3), amp: 0.6 }, flat: 1, N: 4, mess: 80, col: ['#d08a52', '#e7b27a', '#b96c3c', '#f2cf9d'] },
  },
};

// ---------- the 15 convex pentagon tilings
const pcol = ['#ff7a4d', '#7fd0f2', '#ffe2a0', '#f7f8ff', '#a58bff', '#4fc3a8', '#ffa9c6', '#4d8fe0', '#d9a441', '#b8e08a', '#d65b7a', '#9aa7d6'];
const mean2 = (P) => [0, 1].map((i) => P.reduce((s, p) => s + p[i], 0) / P.length);

function pshape(id) {
  const o = X.o['pent' + id];
  const x = o?.x;
  return Array.isArray(x) && x.length === 10 && x.every(Number.isFinite) ? x : PD[id].x;
}

function pentTiles(id, n) {
  const x = pshape(id);
  const raw = pcorn(x).slice(0, 5);
  const { B: block, t } = pblock(raw, PD[id].R);
  const s = Math.sqrt(0.55 / areaOf(raw));
  const or = [];
  const N = [14, 40, 90, 180][n - 1];
  const A = [];
  const r = n < 3 ? 5 : 9;
  const m0 = pap(block[0], mean2(raw));
  block.forEach((m) => {
    const k = m.slice(0, 4).map((v) => Math.round(v * 1e3)).join();
    if (!or.includes(k)) or.push(k);
    const c = or.indexOf(k);
    for (let i = -r; i <= r; i++) {
      for (let j = -r; j <= r; j++) {
        const dx = i * t[0][0] + j * t[1][0] - m0[0];
        const dy = i * t[0][1] + j * t[1][1] - m0[1];
        const q = pap(m, mean2(raw));
        A.push({ d: Math.hypot(q[0] + dx, q[1] + dy), m, dx, dy, c });
      }
    }
  });
  return A.sort((a, b) => a.d - b.d)
    .slice(0, N)
    .map((a) =>
      slab(
        raw.map((p) => {
          const q = pap(a.m, p);
          return [(q[0] + a.dx) * s, (q[1] + a.dy) * s];
        }),
        a.c,
      ),
    );
}

LIB['Pentagon tilings'] = Object.fromEntries(
  Object.keys(PENT).map((id) => [
    'pent' + id,
    {
      n: 'Pentagon type ' + id,
      k: `${PM[id][0]}, ${PM[id][1]}`,
      f: PM[id][2],
      t: PT[id],
      s: '',
      pent: +id,
      col: pcol,
      flat: 1,
      N: 3,
      make: (n) => pentTiles(id, n),
    },
  ]),
);

function pentUI() {
  const i = it();
  const b = $('pent');
  b.hidden = !i.pent;
  if (!i.pent) return;
  const T = PENT[i.pent];
  const x = pshape(i.pent);
  const g = PD[i.pent].g;
  if (b.dataset.k !== X.id) {
    b.dataset.k = X.id;
    $('psl').innerHTML = T.sl
      .map((s) => {
        const [l, h] = g[s];
        const m = (h - l) * 0.02;
        return `<label for="ps-${s}"><span>${s < 'a' ? 'Angle' : 'Side'} ${s} <output id="po-${s}"></output></span><input id="ps-${s}" data-s="${s}" type="range" min="${l + m}" max="${h - m}" step="${s < 'a' ? 0.5 : 0.01}"></label>`;
      })
      .join('');
    $('pnote').textContent = T.sl.length ? '' : 'Every angle and side is fixed, so this one cannot be changed.';
  }
  for (const s of T.sl) {
    const v = x[PK.indexOf(s)];
    $('ps-' + s).value = v;
    $('po-' + s).textContent = s < 'a' ? v.toFixed(0) + '°' : v.toFixed(2);
  }
  $('preset').hidden = !T.sl.length;
  const Q = pcorn(x).slice(0, 5);
  const lo = [0, 1].map((k) => Math.min(...Q.map((p) => p[k])));
  const hi = [0, 1].map((k) => Math.max(...Q.map((p) => p[k])));
  const z = Math.min(190 / (hi[0] - lo[0]), 130 / (hi[1] - lo[1]));
  const W2 = 290;
  const P2 = Q.map((p) => [W2 / 2 + (p[0] - (lo[0] + hi[0]) / 2) * z, 100 - (p[1] - (lo[1] + hi[1]) / 2) * z]);
  const c = mean2(P2);
  const out = (p, d) => {
    const l = dist(p, c) || 1;
    return [p[0] + ((p[0] - c[0]) / l) * d, p[1] + ((p[1] - c[1]) / l) * d];
  };
  const label = (p, s, w) => `<text x="${p[0].toFixed(1)}" y="${(p[1] + 5).toFixed(1)}" text-anchor="middle" font-weight="${w}">${s}</text>`;
  $('pfig').innerHTML =
    `<polygon points="${P2.map((p) => p.map((v) => v.toFixed(1)).join()).join(' ')}"/>` +
    P2.map(
      (p, k) =>
        label(out(p, 20), `${'ABCDE'[k]} ${x[k].toFixed(0)}°`, 700) +
        label(out([(p[0] + P2[(k + 4) % 5][0]) / 2, (p[1] + P2[(k + 4) % 5][1]) / 2], -13), 'abcde'[k], 400),
    ).join('');
}

$('psl').oninput = (e) => {
  const s = e.target.dataset.s;
  const id = it().pent;
  const T = PENT[id];
  const x = pshape(id);
  const h = {};
  T.sl.forEach((k) => (h[k] = x[PK.indexOf(k)]));
  let y = x;
  const a = h[s];
  const b = +e.target.value;
  const n = Math.max(1, Math.ceil(Math.abs(b - a) / (s < 'a' ? 6 : 0.12)));
  let ok = true;
  for (let i = 1; i <= n && ok; i++) {
    h[s] = a + ((b - a) * i) / n;
    const z = psolve(T, h, y);
    if (z) y = z;
    else ok = false;
  }
  opt().x = y;
  $('pnote').textContent = ok ? '' : 'That is as far as it goes while the other settings stay put.';
  later(() => rebuild(false));
};
$('preset').onclick = () => {
  delete opt().x;
  $('pnote').textContent = '';
  rebuild(true);
};

const sideTouch = (a, b) =>
  a.poly.some((p, i) => {
    const q = a.poly[(i + 1) % 5];
    const l = dist(p, q);
    const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    return b.poly.some((r, j) => {
      const s = b.poly[(j + 1) % 5];
      const h = (v) => (v[0] - p[0]) * u[1] - (v[1] - p[1]) * u[0];
      const g = (v) => (v[0] - p[0]) * u[0] + (v[1] - p[1]) * u[1];
      return Math.abs(h(r)) < 1e-4 && Math.abs(h(s)) < 1e-4 && Math.min(l, Math.max(g(r), g(s))) - Math.max(0, Math.min(g(r), g(s))) > 1e-3;
    });
  });

const ITEM = Object.assign({}, ...Object.values(LIB));
function touch(a, A, m) {
  const o = A.filter((b) => b !== a && (!m.cross || b.s !== a.s)).map((b) => ({ b, d: len(sub(a.p, b.p)) }));
  const lo = Math.min(...o.map((x) => x.d));
  return o.filter((x) => x.d < (m.cross ? lo : 2 * m.r[0]) * 1.02).map((x) => x.b);
}
for (const item of Object.values(ITEM)) {
  if (item.M) {
    const m = item.M;
    const A = atoms(m, 3);
    const center = nearest(A.slice(), 1)[0];
    const near = touch(center, A, m);
    item.cn = near.length;
    if (!m.nofill) {
      item.fill = (((m.per || m.at.length) * 4) / 3) * Math.PI * m.r[0] ** 3 / (m.vol || 1);
      item.f = `${Math.round(item.fill * 100)}% filled, ${item.cn} neighbours each`;
    }
  }
}

// ---------- 3D view (Three.js r174)
let ren, scene, cam, ctl, group, env, P = [], rad = 1, mid = [0, 0, 0], pick = null, raf = 0, clip;
const mats = {};
let lastSpread = 1;

const it = () => ITEM[X.id];
const opt = () =>
  (X.o[X.id] ??= {
    n: it().N,
    spread: it().spr ?? (it().flat ? 4 : it().M || it().atoms || it().gy || it().one ? 0 : 8),
    cut: 0,
    mess: it().mess || 0,
    size: it().size || 100,
    lay: false,
    fin: it().fin || (it().M ? (it().M.nofill || it().M.bond ? 'matte' : 'metal') : 'matte'),
  });

function gl() {
  ren = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  ren.outputColorSpace = THREE.SRGBColorSpace;
  ren.localClippingEnabled = true;

  scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b2354');
  cam = new THREE.PerspectiveCamera(32, 1, 0.05, 500);
  cam.up.set(0, 0, 1);

  // Environment map room (matches original r128 lighting/reflections under modern color management)
  const r = new THREE.Scene();
  const box = (c, s, p) => {
    const col = new THREE.Color(c).multiplyScalar(p[3] || 1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(p[0], p[1], p[2]);
    r.add(m);
  };
  box('#4a5488', [20, 20, 20], [0, 0, 0, 2.2]);
  box('#ffffff', [9, 9, 0.2], [0, 0, 9.5, 5]);
  box('#ffe3c8', [0.2, 7, 7], [9.5, 2, 2, 3]);
  box('#b5dcff', [7, 0.2, 7], [-2, -9.5, 1, 3]);
  const pmrem = new THREE.PMREMGenerator(ren);
  env = pmrem.fromScene(r, 0.03).texture;
  pmrem.dispose();

  // Physical lighting units in Three r155+ scale directional/hemisphere intensities by ~pi relative to r128
  scene.add(new THREE.HemisphereLight('#ffffff', '#5661a0', 0.42 * Math.PI));
  const s = new THREE.DirectionalLight('#ffffff', 0.6 * Math.PI);
  s.position.set(0.5, 1, 1);
  cam.add(s);
  scene.add(cam);

  ctl = new OrbitControls(cam, $('gl'));
  ctl.enableDamping = false;
  ctl.addEventListener('change', draw);
  ctl.autoRotateSpeed = 1.6;
  clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e3);
}

let diffOn = false;
const draw = () => {
  if (!raf) {
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (!ren || editing) return;
      if (ctl.autoRotate) ctl.update();
      ren.render(scene, cam);
      if (diffOn && !editing) {
        $('diffNote').textContent = renderDiffraction($('diffCanvas'), P, cam);
      }
      if (ctl.autoRotate) draw();
    });
  }
};

function mat(c, ghost) {
  const f = opt().fin;
  const id = [c, ghost, f].join();
  return (mats[id] ??= (() => {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(c),
      envMap: env,
      envMapIntensity: f === 'metal' ? 1.1 : 0.28,
      metalness: f === 'metal' ? 0.9 : 0,
      roughness: f === 'metal' ? 0.27 : f === 'glass' ? 0.08 : 0.6,
    });
    if (ghost || f === 'glass') {
      m.transparent = true;
      m.opacity = ghost ? 0.06 : 0.42;
      m.depthWrite = false;
    }
    return m;
  })());
}

const lineM = {};
const lm = (g) => (lineM[g] ??= new THREE.LineBasicMaterial({ color: g ? '#7e8ad0' : '#131a45', transparent: g, opacity: g ? 0.2 : 1 }));

const line3 = (e) => {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(e, 3));
  return b;
};

function geo(p) {
  const o = [];
  const e = [];
  if (p.poly) {
    const sh = new THREE.Shape(p.poly.map((v) => new THREE.Vector2(v[0] - p.p[0], v[1] - p.p[1])));
    const x = new THREE.ExtrudeGeometry(sh, { depth: p.h, bevelEnabled: false });
    p.poly.forEach((v, i) => {
      const w = p.poly[(i + 1) % p.poly.length];
      for (const z of [0, p.h]) e.push(v[0] - p.p[0], v[1] - p.p[1], z, w[0] - p.p[0], w[1] - p.p[1], z);
    });
    for (const l of p.ink || []) {
      for (let i = 0; i < l.length - 1; i++) {
        const a = l[i];
        const b = l[i + 1];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = (-(b[1] - a[1]) / d) * 0.022;
        const ny = ((b[0] - a[0]) / d) * 0.022;
        for (let k = -3; k <= 3; k++) {
          const s = k / 3;
          const t = Math.sqrt(1 - s * s) * 0.022;
          const ux = ((b[0] - a[0]) / d) * t;
          const uy = ((b[1] - a[1]) / d) * t;
          e.push(
            a[0] + nx * s - ux - p.p[0],
            a[1] + ny * s - uy - p.p[1],
            p.h + 0.003,
            b[0] + nx * s + ux - p.p[0],
            b[1] + ny * s + uy - p.p[1],
            p.h + 0.003,
          );
        }
      }
    }
    return [x, line3(e)];
  }
  for (const f of p.f) {
    const q = f.map((v) => sub(v, p.p));
    for (let i = 1; i < q.length - 1; i++) o.push(...q[0], ...q[i], ...q[i + 1]);
    q.forEach((v, i) => e.push(...v, ...q[(i + 1) % q.length]));
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(o, 3));
  b.computeVertexNormals();
  return [b, line3(e)];
}

function tpmsGeom(kind, n) {
  const { v, nr } = tpmsMeshData(kind, n);
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return b;
}

const colours = () => {
  if (it().make === escher) return pals[S.pal].map((c) => ({ '#1d2a5b': '#6f83e0', '#111111': '#565c6b' })[c] || c);
  if (it().custom === 'alloy') {
    if (opt().strain) return STRAIN_COLORS;
    const sp = ALLOYS[opt().alloyKind || 'brass'];
    return [sp.hostCol, sp.soluteCol, sp.thirdCol || '#69c9b4'];
  }
  return it().col || pal.mix;
};

function rebuild(refit) {
  const I3 = it();
  const o = opt();
  if (ren) {
    if (group) {
      scene.remove(group);
      const s = new Set();
      group.traverse((m) => m.geometry && s.add(m.geometry));
      s.forEach((x) => x.dispose());
    }
    group = new THREE.Group();
    scene.add(group);
  }
  pick = null;
  if (I3.gy) {
    P = [];
    mid = [o.n / 2, o.n / 2, o.n / 2];
    rad = o.n * 0.87;
    if (ren) {
      const b = tpmsGeom(I3.gy, o.n);
      for (const [c, side] of [['#ff7a4d', THREE.FrontSide], ['#7fd0f2', THREE.BackSide]]) {
        const m = mat(c).clone();
        m.side = side;
        m.clippingPlanes = [clip];
        m.color.set(c);
        const q = new THREE.Mesh(b, m);
        q.position.set(...mid.map((v) => -v));
        group.add(q);
      }
    }
  } else {
    P = I3.L ? cells(I3.L, o.n, o.mess) : I3.M ? atoms(I3.M, o.n) : I3.make(o.n);
    const lo = [0, 1, 2].map((i) => Math.min(...P.map((p) => p.p[i])));
    const hi = [0, 1, 2].map((i) => Math.max(...P.map((p) => p.p[i])));
    mid = lo.map((v, i) => (v + hi[i]) / 2);
    const nr = unit(I3.nrm || (I3.flat ? [1, 0, 0] : [0, 0, 1]));
    P.forEach((p) => (p.h0 = dot(p.p, nr)));
    const ext = (p) => p.r || Math.max(...(p.poly ? p.poly.map((v) => [...v, 0]) : p.f.flat()).map((v) => len(sub(v, p.p))));
    rad = Math.max(...P.map((p) => len(sub(p.p, mid)) + ext(p) * 0.8));
    if (ren) {
      const sph = (I3.M || I3.atoms) && new THREE.SphereGeometry(1, 28, 20);
      for (const p of P) {
        if (p.r) {
          p.m = new THREE.Mesh(sph);
        } else {
          const [a, b] = geo(p);
          p.m = new THREE.Mesh(a);
          p.e = new THREE.LineSegments(b);
          p.m.add(p.e);
        }
        p.m.userData.p = p;
        group.add(p.m);
      }
      if (I3.M?.bond || I3.bonds) {
        const cy = new THREE.CylinderGeometry(0.045, 0.045, 1, 10);
        group.bonds = [];
        P.forEach((a, i) => {
          for (let j = i + 1; j < P.length; j++) {
            const b = P[j];
            if (I3.bonds && a.s !== b.s) continue; // Keep Ice VII's two interpenetrating networks distinct!
            const lim = a.bondMax || a.r * 2.02;
            const d = len(sub(a.p, b.p));
            if (d < lim) {
              const col = I3.bonds ? colours()[a.c % colours().length] : '#ffffff';
              const m = new THREE.Mesh(cy, mat(col));
              m.scale.y = d;
              m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...sub(b.p, a.p)).normalize());
              m.userData.ab = [a, b];
              group.add(m);
              group.bonds.push(m);
            }
          }
        });
      }
    }
  }
  lastSpread = 0;
  apply();
  if (refit) aim(false);
  panel();
}

function meets(a) {
  if (it().M) return touch(a, P, it().M);
  if (it().atoms) return P.filter((b) => b !== a && len(sub(a.p, b.p)) < (a.r + b.r) * 1.18);
  if (it().pent) return P.filter((b) => b !== a && dist(a.p, b.p) < 4 && sideTouch(a, b));
  const pts = (p) =>
    p.poly
      ? p.poly.map((v, i) => {
          const w = p.poly[(i + 1) % p.poly.length];
          return [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2, 0];
        })
      : p.f.map(mean);
  const A = pts(a);
  return P.filter((b) => b !== a && len(sub(a.p, b.p)) < 6 && pts(b).some((q) => A.some((r) => len(sub(q, r)) < 2e-3)));
}

function apply() {
  const o = opt();
  const C = colours();
  const k = 1 + (o.spread / 100) * 1.4;
  if (!ren) return;
  const hs = P.map((p) => p.h0);
  const lo = Math.min(...hs);
  const hi = Math.max(...hs);
  const lim = hi - ((hi - lo) * o.cut) / 100 + 1e-6;
  const nb = pick && new Set(meets(pick));
  clip.constant = it().gy ? o.n / 2 - (o.n * o.cut) / 100 : 1e3;
  for (const p of P) {
    p.on = p.h0 <= lim;
    p.m.visible = p.on;
    p.m.position.set(...p.p.map((v, i) => (v - mid[i]) * k));
    const gh = nb && p !== pick && !nb.has(p);
    p.m.material = mat(p === pick ? '#ff4f9a' : o.lay && it().M?.lay ? pal.mix[p.l] : C[p.c % C.length], gh);
    p.m.renderOrder = gh ? 2 : 0;
    if (p.r) p.m.scale.setScalar((p.r * o.size) / 100);
    if (p.e) p.e.material = lm(!!gh);
  }
  for (const m of group?.bonds || []) {
    const [a, b] = m.userData.ab;
    m.visible = a.on && b.on && k < 1.01 && (!nb || a === pick || b === pick);
    m.position.set(...a.p.map((v, i) => (v + b.p[i]) / 2 - mid[i]));
  }
  const s = k;
  if (lastSpread) cam.position.multiplyScalar(1 + (s / lastSpread - 1) * 0.85);
  lastSpread = s;
  draw();
}

function aim(front) {
  if (!ren) return;
  const F = it().flat;
  const n = front
    ? unit(F ? [0, 0, 1] : it().nrm || (it().one ? [0, 0, 1] : [1, 0, 0]))
    : unit(it().one ? [0.35, -0.5, 0.9] : F ? [0.25, -0.75, 0.95] : [1, -0.62, 0.55]);
  const w = $('stage').clientWidth / $('stage').clientHeight;
  const k = 1 + (opt().spread / 100) * 1.4 * 0.85;
  const d = (rad * k * (F ? 0.95 : 1.08)) / Math.sin((16 * Math.PI) / 180) / Math.min(1, w);
  ctl.target.set(0, 0, 0);
  cam.position.set(...n.map((v) => v * d));
  if (front && Math.abs(n[2]) > 0.999) cam.position.y = -d * 0.001;
  cam.far = d * 6;
  cam.near = d / 200;
  cam.updateProjectionMatrix();
  ctl.minDistance = rad * 0.4;
  ctl.maxDistance = d * 4;
  ctl.update();
  draw();
}

function panel() {
  const i = it();
  const o = opt();
  document.querySelectorAll('#list button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === X.id));
  $('kind').textContent = i.k;
  $('name').textContent = i.n;
  $('fact').textContent = i.f;
  $('text').textContent = i.t;
  $('seen').textContent = i.pent
    ? `Repeats every ${PENT[i.pent].k} tiles. Tiles of the same colour face the same way.`
    : 'Seen in: ' + i.s + '.';
  pentUI();

  // Custom model panels: Hat, Steel, Dislocation
  $('hatBox').hidden = i.custom !== 'hat';
  if (i.custom === 'hat') {
    const mv = o.morph ?? 36.6;
    $('hatMorph').value = mv;
    const tag = Math.abs(mv - 36.6) < 2 ? ' (Hat)' : Math.abs(mv - 50) < 2 ? ' (Tile 1,1)' : Math.abs(mv - 63.4) < 2 ? ' (Turtle)' : mv < 12 ? ' (Chevron)' : mv > 88 ? ' (Comet)' : '';
    $('hatMorphO').textContent = `${mv.toFixed(1)}%${tag}`;
  }

  $('steelBox').hidden = i.custom !== 'steel';
  if (i.custom === 'steel') {
    const temp = o.temp ?? 20;
    const q = !!o.quenched;
    const si = steelPhaseInfo(temp, q);
    $('steelTemp').value = temp;
    $('steelTempO').textContent = q ? '20 °C (quenched)' : `${temp} °C`;
    $('fact').textContent = si.phase;
    $('steelMeta').textContent = `${si.lattice}. ${si.solubility}.`;
    $('steelQuench').disabled = temp < 900 || q;
    $('steelAnneal').disabled = !q && temp <= 20;
  }

  $('dislBox').hidden = i.custom !== 'dislocation';
  if (i.custom === 'dislocation') {
    const glv = Math.round(o.glide ?? 25);
    $('dislGlide').value = glv;
    $('dislGlideO').textContent = o.pinned && glv > 42 ? `${glv}% (pinned!)` : `${glv}%`;
    $('dislPin').setAttribute('aria-pressed', !!o.pinned);
    $('dislPlay').setAttribute('aria-pressed', !!dislAnim);
    $('dislPlay').textContent = dislAnim ? 'Pause slip' : 'Play slip';
  }

  $('alloyBox').hidden = i.custom !== 'alloy';
  if (i.custom === 'alloy') {
    const kind = o.alloyKind || 'brass';
    const spec = ALLOYS[kind];
    const pct = Math.min(spec.maxPct, o.alloyPct ?? spec.defaultPct);
    o.alloyPct = pct;
    const desc = spec.describe(pct);
    document.querySelectorAll('#alloyKind button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.alloy === kind));
    $('alloyPct').max = spec.maxPct;
    $('alloyPct').value = pct;
    $('alloyPctL').innerHTML = `${spec.solute} content <output id="alloyPctO">${pct}% ${spec.solute}</output>`;
    $('alloyStrain').setAttribute('aria-pressed', !!o.strain);
    $('fact').textContent = desc.phase;
    $('alloyMeta').textContent = o.strain ? 'Heat map: blue = relaxed lattice, red = high elastic bond strain around mismatched atoms.' : desc.note;
  }

  $('nitBox').hidden = i.custom !== 'nitinol';
  if (i.custom === 'nitinol') {
    const hot = !!o.nitHot;
    const bend = Math.round(o.nitBend ?? 0);
    $('nitBend').value = hot ? 0 : bend;
    $('nitBend').disabled = hot;
    $('nitBendO').textContent = hot ? '0% (recovered!)' : `${bend}%`;
    $('nitCool').setAttribute('aria-pressed', !hot);
    $('nitHeat').setAttribute('aria-pressed', hot);
    $('fact').textContent = hot ? 'Austenite (cubic B2, memory shape)' : bend > 20 ? 'Detwinned martensite (bent)' : 'Twinned martensite (cold, balanced)';
    $('nitMeta').textContent = hot
      ? 'Heated above transformation temperature: every sheared twin flips straight back into cubic order.'
      : 'Drag Bend to detwin the zigzag layers, then click "Heat to recover!" to watch shape memory in action.';
  }

  $('iceBox').hidden = i.custom !== 'ice';
  if (i.custom === 'ice') {
    const pGpa = +(o.icePress ?? 0);
    const info = icePolymorphInfo(pGpa);
    $('icePress').value = pGpa;
    $('icePressO').textContent = `${pGpa.toFixed(1)} GPa`;
    document.querySelectorAll('#iceBox [data-ice]').forEach((b) => b.setAttribute('aria-pressed', info.isHigh ? +b.dataset.ice >= 2 : +b.dataset.ice < 2));
    $('fact').textContent = `${info.name} · ${info.density}`;
    $('iceMeta').textContent = info.note;
  }

  // Save & Share box for customisable designs (Escher, Hat, Pentagons 1-13)
  const canSave = X.id === 'escher' || X.id === 'hat' || (i.pent && PENT[i.pent].sl.length > 0);
  $('saveBox').hidden = !canSave;
  if (canSave) renderSavedList();

  $('amount').value = o.n;
  $('amountO').textContent = i.gy ? `${o.n ** 3} repeat${o.n > 1 ? 's' : ''}` : `${P.length} ${i.M || i.atoms ? 'atoms' : 'pieces'}`;
  $('spread').value = o.spread;
  $('cut').value = o.cut;
  $('mess').value = o.mess;
  $('messO').textContent = o.mess ? o.mess + '%' : 'none';
  $('size').value = o.size;
  $('sizeO').textContent = o.size === 100 ? 'full' : o.size + '%';
  const sh = (id, v) => ($(id).closest('label').hidden = !v);
  sh('amount', !i.one);
  sh('spread', !i.gy);
  sh('cut', !i.one);
  sh('mess', i.L);
  sh('size', i.M || i.atoms);
  $('layers').hidden = !(i.M?.lay && i.M.rep > 1);
  $('layers').setAttribute('aria-pressed', o.lay);
  $('edit').hidden = X.id !== 'escher';
  document.querySelectorAll('#fin button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === o.fin));

  // Print controls visibility
  $('stlPiece').hidden = !!i.gy;
  $('stlPiece').textContent = pick ? 'STL selected piece' : 'STL single piece';
  const isFlat = !!i.flat;
  $('pThickRow').hidden = !isFlat;
  $('pGapRow').hidden = !isFlat;
  $('pBevelRow').hidden = !isFlat;
  $('pTrayRow').hidden = !isFlat;
  updatePrintLabels();

  $('clear').hidden = !pick;
  if (pick) {
    const q = meets(pick).length;
    const deep = i.cn && q < i.cn && !i.M?.cross ? ` Deep inside it would touch ${i.cn}.` : '';
    $('pickT').textContent = pick.r
      ? `This atom touches ${q} others here.${deep}`
      : pick.poly
        ? `This tile shares edges with ${q} others here.`
        : `This piece has ${pick.f.length} faces and meets ${q} others here face to face.`;
  } else {
    $('pickT').textContent = i.gy ? '' : `Click ${i.M || i.atoms ? 'an atom' : 'a piece'} to see what it touches.`;
  }
  save();
}

function go(id) {
  if (!ITEM[id]) return;
  if (X.id !== id) { stopDislAnim(); stopNitAnim(); }
  X.id = id;
  $('stlNote').textContent = '';
  $('shareNote').textContent = '';
  if (editing) edit(false);
  rebuild(true);
  const b = document.querySelector(`#list [data-k="${id}"]`);
  const l = $('list');
  if (b && l.scrollWidth > l.clientWidth) l.scrollLeft += b.getBoundingClientRect().left - l.getBoundingClientRect().left - 90;
}

function edit(v) {
  editing = v;
  $('tile').hidden = $('editor').hidden = !v;
  $('gl').style.visibility = v ? 'hidden' : '';
  $('views').hidden = $('info').hidden = v;
  if (v) $('diffBox').hidden = true;
  else $('diffBox').hidden = !diffOn;
  if (v) {
    size();
    info();
    drawTile();
  } else {
    anim = null;
    rebuild(false);
    size();
  }
}

const size = () => {
  const r = $('stage').getBoundingClientRect();
  const d = devicePixelRatio || 1;
  W = r.width;
  Hh = r.height;
  if (editing) {
    tc.width = W * d;
    tc.height = Hh * d;
    drawTile();
  }
  if (ren && W) {
    ren.setSize(W, Hh, false);
    cam.aspect = W / Hh;
    cam.updateProjectionMatrix();
    draw();
  }
};

$('list').innerHTML = Object.entries(LIB)
  .map(([g, o]) => `<section><h3>${g}</h3>${Object.entries(o).map(([k, i]) => `<button type="button" data-k="${k}">${i.n}</button>`).join('')}</section>`)
  .join('');
$('list').onclick = (e) => {
  const k = e.target.dataset.k;
  if (k) {
    if (location.hash === '#' + k) go(k);
    else location.hash = k;
  }
};
addEventListener('hashchange', () => applyHash(location.hash));
addEventListener('pointerdown', () => $('stage').classList.add('mouse'), true);
addEventListener('keydown', () => $('stage').classList.remove('mouse'), true);

$('amount').oninput = (e) => {
  opt().n = +e.target.value;
  rebuild(true);
};
$('mess').oninput = (e) => {
  opt().mess = +e.target.value;
  later(() => rebuild(false));
};
for (const k of ['spread', 'cut', 'size']) {
  $(k).oninput = (e) => {
    opt()[k] = +e.target.value;
    apply();
    panel();
  };
}
$('layers').onclick = () => {
  opt().lay = !opt().lay;
  apply();
  panel();
};
$('fin').onclick = (e) => {
  const f = e.target.dataset.f;
  if (f) {
    opt().fin = f;
    it().gy ? rebuild(false) : apply();
    for (const m of group?.bonds || []) m.material = mat('#ffffff');
    panel();
  }
};
$('front').onclick = () => aim(true);
$('home').onclick = () => aim(false);
$('spin').onclick = () => {
  if (!ctl) return;
  ctl.autoRotate = !ctl.autoRotate;
  $('spin').setAttribute('aria-pressed', ctl.autoRotate);
  draw();
};
$('clear').onclick = () => {
  pick = null;
  apply();
  panel();
};
// ---------- Custom controls: Hat continuum, Steel phase, Dislocation slip
$('hatMorph').oninput = (e) => {
  opt().morph = +e.target.value;
  later(() => rebuild(false));
};
$('hatBox').onclick = (e) => {
  const v = e.target.dataset.hat;
  if (v !== undefined) {
    opt().morph = +v;
    rebuild(false);
  }
};

$('steelTemp').oninput = (e) => {
  opt().temp = +e.target.value;
  opt().quenched = false;
  later(() => rebuild(false));
};
$('steelQuench').onclick = () => {
  opt().temp = 20;
  opt().quenched = true;
  rebuild(false);
};
$('steelAnneal').onclick = () => {
  opt().temp = 20;
  opt().quenched = false;
  rebuild(false);
};

let dislAnim = 0;
function stopDislAnim() {
  if (dislAnim) {
    cancelAnimationFrame(dislAnim);
    dislAnim = 0;
  }
}
function startDislAnim() {
  stopDislAnim();
  let last = performance.now();
  const tick = (now) => {
    if (X.id !== 'dislocation') { stopDislAnim(); return; }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const o = opt();
    let g = (o.glide ?? 25) + dt * 28;
    if (g > 100) g = 0;
    o.glide = g;
    rebuild(false);
    dislAnim = requestAnimationFrame(tick);
  };
  dislAnim = requestAnimationFrame(tick);
}
$('dislGlide').oninput = (e) => {
  stopDislAnim();
  opt().glide = +e.target.value;
  later(() => rebuild(false));
};
$('dislPlay').onclick = () => {
  if (dislAnim) { stopDislAnim(); panel(); }
  else { startDislAnim(); panel(); }
};
$('dislPin').onclick = () => {
  opt().pinned = !opt().pinned;
  rebuild(false);
};

// ---------- Alloy Mixer, Nitinol Shape-Memory, Ice Polymorphs, and Diffraction Scope
$('alloyKind').onclick = (e) => {
  const k = e.target.dataset.alloy;
  if (!k) return;
  opt().alloyKind = k;
  opt().alloyPct = ALLOYS[k].defaultPct;
  rebuild(false);
};
$('alloyPct').oninput = (e) => {
  opt().alloyPct = +e.target.value;
  later(() => rebuild(false));
};
$('alloyStrain').onclick = () => {
  opt().strain = !opt().strain;
  rebuild(false);
};

let nitAnim = 0;
function stopNitAnim() {
  if (nitAnim) { cancelAnimationFrame(nitAnim); nitAnim = 0; }
}
$('nitBend').oninput = (e) => {
  stopNitAnim();
  opt().nitHot = false;
  opt().nitBend = +e.target.value;
  later(() => rebuild(false));
};
$('nitCool').onclick = () => {
  stopNitAnim();
  opt().nitHot = false;
  rebuild(false);
};
$('nitHeat').onclick = () => {
  stopNitAnim();
  const o = opt();
  if (still || (o.nitBend ?? 0) <= 1) {
    o.nitHot = true;
    o.nitBend = 0;
    rebuild(false);
    return;
  }
  const startBend = o.nitBend ?? 0;
  const t0 = performance.now();
  const dur = 750;
  const stepNit = (now) => {
    if (X.id !== 'nitinol') { stopNitAnim(); return; }
    const u = Math.min(1, (now - t0) / dur);
    const ease = 1 - (1 - u) ** 3;
    o.nitBend = startBend * (1 - ease);
    if (u >= 1) {
      o.nitHot = true;
      o.nitBend = 0;
      nitAnim = 0;
      rebuild(false);
      return;
    }
    rebuild(false);
    nitAnim = requestAnimationFrame(stepNit);
  };
  nitAnim = requestAnimationFrame(stepNit);
};

$('icePress').oninput = (e) => {
  opt().icePress = +e.target.value;
  later(() => rebuild(false));
};
$('iceBox').onclick = (e) => {
  const v = e.target.dataset.ice;
  if (v !== undefined) {
    opt().icePress = +v;
    rebuild(true);
  }
};

function setDiffraction(on) {
  diffOn = on;
  $('diffBtn').setAttribute('aria-pressed', on);
  $('diffBox').hidden = !on || editing;
  if (on) draw();
}
$('diffBtn').onclick = () => setDiffraction(!diffOn);
$('diffClose').onclick = () => setDiffraction(false);

// ---------- Save & Share custom designs (localStorage + URL hash encoding)
const PRESETS_KEY = 'shapes-that-fit-presets';
const loadPresets = () => {
  try { return JSON.parse(localStorage.getItem(PRESETS_KEY)) || []; } catch { return []; }
};
const savePresets = (list) => {
  try { localStorage.setItem(PRESETS_KEY, JSON.stringify(list)); } catch {}
};

function encodeB64Url(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeB64Url(str) {
  const pad = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function captureCustomPayload() {
  if (X.id === 'escher') return { id: 'escher', base: S.base, shape: copy(S.shapes[S.base]), smooth: S.smooth, pal: S.pal };
  if (X.id === 'hat') return { id: 'hat', morph: +(opt().morph ?? 36.6).toFixed(1) };
  if (it().pent) return { id: X.id, x: pshape(it().pent).map((v) => +v.toFixed(4)) };
  return null;
}

function restoreCustomPayload(p) {
  if (!p || !ITEM[p.id]) return false;
  if (p.id === 'escher' && p.base && B[p.base] && p.shape?.pts) {
    S.base = p.base;
    S.shapes[p.base] = copy(p.shape);
    if (typeof p.smooth === 'boolean') S.smooth = p.smooth;
    if (typeof p.pal === 'number') S.pal = p.pal;
    X.id = 'escher';
    return true;
  }
  if (p.id === 'hat' && Number.isFinite(p.morph)) {
    X.id = 'hat';
    opt().morph = p.morph;
    return true;
  }
  if (ITEM[p.id].pent && Array.isArray(p.x) && p.x.length === 10) {
    X.id = p.id;
    opt().x = p.x;
    return true;
  }
  return false;
}

function renderSavedList() {
  const list = loadPresets().filter((p) => p.payload.id === X.id);
  $('savedList').innerHTML = list
    .map(
      (p) =>
        `<div class="saved-item"><button type="button" data-load="${p.uid}">${p.name}</button><button type="button" class="rm" data-rm="${p.uid}" aria-label="Delete ${p.name}">×</button></div>`,
    )
    .join('');
}

$('saveDesign').onclick = () => {
  const payload = captureCustomPayload();
  if (!payload) return;
  const list = loadPresets();
  const count = list.filter((p) => p.payload.id === X.id).length + 1;
  const defaultName =
    X.id === 'escher'
      ? `${B[S.base].name} #${count}`
      : X.id === 'hat'
        ? `Hat morph ${payload.morph}%`
        : `${it().n} #${count}`;
  list.unshift({ uid: Date.now().toString(36), name: defaultName, payload });
  savePresets(list.slice(0, 30));
  renderSavedList();
  $('shareNote').textContent = `Saved "${defaultName}" on this device.`;
};

$('savedList').onclick = (e) => {
  const loadId = e.target.dataset.load;
  const rmId = e.target.dataset.rm;
  if (loadId) {
    const found = loadPresets().find((p) => p.uid === loadId);
    if (found && restoreCustomPayload(found.payload)) {
      rebuild(false);
      $('shareNote').textContent = `Loaded "${found.name}".`;
    }
  } else if (rmId) {
    savePresets(loadPresets().filter((p) => p.uid !== rmId));
    renderSavedList();
  }
};

$('shareLink').onclick = async () => {
  const payload = captureCustomPayload();
  if (!payload) return;
  const encoded = encodeB64Url(payload);
  const url = `${location.origin}${location.pathname}#${X.id}?d=${encoded}`;
  history.replaceState(null, '', `#${X.id}?d=${encoded}`);
  let ok = true;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    ok = false;
  }
  $('shareNote').textContent = ok ? 'Share link copied to clipboard.' : 'Link updated in your address bar — copy it from there.';
};

function applyHash(rawHash) {
  const clean = (rawHash || '').replace(/^#/, '');
  const [id, qs] = clean.split('?');
  if (qs) {
    const params = new URLSearchParams(qs);
    const d = params.get('d');
    if (d) {
      try {
        const payload = decodeB64Url(d);
        if (restoreCustomPayload(payload)) {
          go(payload.id);
          return;
        }
      } catch {}
    }
  }
  if (ITEM[id]) go(id);
}

// ---------- Interactive Guided Stories
let activeStory = null;
let storyIdx = 0;

function renderStoryCard() {
  const card = $('storyCard');
  if (!activeStory) {
    card.innerHTML =
      `<div class="story-head"><span class="story-kicker">Interactive guided tours</span><button type="button" id="storyClose">Close</button></div>` +
      `<div class="story-list">${STORIES.map(
        (s) => `<button type="button" data-story="${s.id}"><strong>${s.title}</strong><span>${s.subtitle} · ${s.steps.length} steps</span></button>`,
      ).join('')}</div>`;
    return;
  }
  const st = activeStory.steps[storyIdx];
  card.innerHTML =
    `<div class="story-head"><span class="story-kicker">${activeStory.title} · ${storyIdx + 1}/${activeStory.steps.length}</span><button type="button" id="storyClose">Close</button></div>` +
    `<h3>${st.title}</h3><p>${st.body}</p>` +
    `<div class="row"><button type="button" id="storyPrev" ${storyIdx === 0 ? 'disabled' : ''}>← Back</button>` +
    `<button type="button" id="storyNext">${storyIdx < activeStory.steps.length - 1 ? 'Next →' : 'Done'}</button>` +
    `<button type="button" id="storyAll">All stories</button></div>`;
}

function runStoryStep() {
  if (!activeStory) return;
  const st = activeStory.steps[storyIdx];
  stopDislAnim();
  X.id = st.model;
  if (editing) edit(false);
  const o = opt();
  if (st.opts) Object.assign(o, st.opts);
  if (st.extra) {
    if (st.extra.temp !== undefined) o.temp = st.extra.temp;
    if (st.extra.quenched !== undefined) o.quenched = st.extra.quenched;
    if (st.extra.morph !== undefined) o.morph = st.extra.morph;
    if (st.extra.glide !== undefined) o.glide = st.extra.glide;
    if (st.extra.pinned !== undefined) o.pinned = st.extra.pinned;
    if (st.extra.alloyKind !== undefined) o.alloyKind = st.extra.alloyKind;
    if (st.extra.alloyPct !== undefined) o.alloyPct = st.extra.alloyPct;
    if (st.extra.strain !== undefined) o.strain = st.extra.strain;
    if (st.extra.nitHot !== undefined) o.nitHot = st.extra.nitHot;
    if (st.extra.nitBend !== undefined) o.nitBend = st.extra.nitBend;
    if (st.extra.icePress !== undefined) o.icePress = st.extra.icePress;
    if (st.extra.diff !== undefined) setDiffraction(!!st.extra.diff);
  }
  rebuild(true);
  if (st.front) aim(true);
  if (st.extra?.play && !still) startDislAnim();
  renderStoryCard();
}

$('storiesBtn').onclick = () => {
  const card = $('storyCard');
  if (!card.hidden) {
    card.hidden = true;
    stopDislAnim();
    return;
  }
  activeStory = null;
  card.hidden = false;
  renderStoryCard();
};

$('storyCard').onclick = (e) => {
  if (e.target.id === 'storyClose') {
    $('storyCard').hidden = true;
    stopDislAnim();
    return;
  }
  if (e.target.id === 'storyAll') {
    activeStory = null;
    stopDislAnim();
    renderStoryCard();
    return;
  }
  if (e.target.id === 'storyPrev' && activeStory && storyIdx > 0) {
    storyIdx--;
    runStoryStep();
    return;
  }
  if (e.target.id === 'storyNext' && activeStory) {
    if (storyIdx < activeStory.steps.length - 1) {
      storyIdx++;
      runStoryStep();
    } else {
      $('storyCard').hidden = true;
      stopDislAnim();
    }
    return;
  }
  const sb = e.target.closest('[data-story]');
  if (sb) {
    activeStory = STORIES.find((s) => s.id === sb.dataset.story) || null;
    storyIdx = 0;
    runStoryStep();
  }
};

// ---------- AD5X 3D Print Studio (STL & Multicolour 3MF)
let customPrintSize = false;
function updatePrintLabels() {
  $('pSizeO').textContent = customPrintSize ? `${$('pSize').value} mm` : 'auto';
  $('pThickO').textContent = `${$('pThick').value} mm`;
  $('pGapO').textContent = `${(+$('pGap').value).toFixed(2)} mm`;
}
$('pSize').oninput = () => { customPrintSize = true; updatePrintLabels(); };
$('pThick').oninput = updatePrintLabels;
$('pGap').oninput = updatePrintLabels;

function runPrintExport(format, single) {
  const i = it();
  const o = opt();
  const note = $('stlNote');
  const sizeOverride = customPrintSize ? +$('pSize').value : null;
  const thicknessMm = +$('pThick').value;
  const clearanceMm = +$('pGap').value;
  const bevel = $('pBevel').checked;
  const includeTray = $('pTray').checked && !single;
  const ext = format === '3mf' ? '3mf' : 'stl';

  try {
    if (i.gy) {
      note.textContent = `Generating watertight ${i.n} solid…`;
      setTimeout(() => {
        try {
          const g = solidTPMSGeometry(i.gy, o.n, o.cut);
          const m = new THREE.Mesh(g);
          const targetMm = sizeOverride || 100;
          const fname = `tessellarium-${X.id}-${o.n}x.${ext}`;
          const res =
            format === '3mf'
              ? groupsTo3MF([{ name: i.n, color: '#ff7a4d', meshes: [m] }], { targetSizeMm: targetMm, label: i.n })
              : meshesToBinarySTL([m], { targetSizeMm: targetMm, label: i.n });
          g.dispose();
          format === '3mf' ? download3MF(res.buffer, fname) : downloadSTL(res.buffer, fname);
          note.textContent = `Saved ${fname} (${res.sizeMm.map((v) => Math.round(v)).join(' × ')} mm, ${res.triangles.toLocaleString()} tris).`;
        } catch (err) {
          note.textContent = 'Export failed: ' + err.message;
        }
      }, 20);
      return;
    }

    const visible = P.filter((p) => p.on && p.m);
    if (!visible.length) {
      note.textContent = 'Nothing visible to export.';
      return;
    }

    const selected = single
      ? [pick && pick.on ? pick : visible.reduce((best, p) => (len(sub(p.p, mid)) < len(sub(best.p, mid)) ? p : best), visible[0])]
      : visible;
    const C = colours();
    const suffix = single ? 'piece' : includeTray ? 'puzzle-tray' : 'model';
    const fname = `tessellarium-${X.id}-${suffix}.${ext}`;

    // Flat tiles: use exact mm clearance shrink, chamfer bevels, colour groups & optional puzzle tray!
    if (i.flat && selected[0]?.poly) {
      const k = 1 + (o.spread / 100) * 1.4;
      const targetMm = sizeOverride || (single ? 50 : 120);
      const { groups, disposables } = buildPrintableFlatGroups(selected, {
        targetSizeMm: targetMm,
        thicknessMm,
        clearanceMm: single ? 0 : clearanceMm,
        bevel,
        includeTray,
        spreadFactor: single ? 1 : k,
        mid,
        colours: C,
      });
      const res =
        format === '3mf'
          ? groupsTo3MF(groups, { preScaledMm: true, label: `${X.id}-${suffix}` })
          : meshesToBinarySTL(groups, { preScaledMm: true, label: `${X.id}-${suffix}` });
      disposables.forEach((g) => g.dispose());
      format === '3mf' ? download3MF(res.buffer, fname) : downloadSTL(res.buffer, fname);
      const extra = format === '3mf' ? `, ${res.colours} colours` : '';
      note.textContent = `Saved ${fname} (${res.sizeMm.map((v) => Math.round(v)).join(' × ')} mm, ${res.triangles.toLocaleString()} tris${extra}).`;
      return;
    }

    // 3D solids & atomic crystals: group meshes by colour for multicolour 3MF
    const byColor = new Map();
    for (const p of selected) {
      const colHex = o.lay && i.M?.lay ? pal.mix[p.l] : C[p.c % C.length];
      if (!byColor.has(colHex)) byColor.set(colHex, []);
      byColor.get(colHex).push(p.m);
    }
    if (!single) {
      const bonds = (group?.bonds || []).filter((b) => b.visible);
      if (bonds.length) byColor.set('#ffffff', [...(byColor.get('#ffffff') || []), ...bonds]);
    }
    const groups = [...byColor.entries()].map(([color, meshes], idx) => ({
      name: `${i.n} Colour ${idx + 1}`,
      color,
      meshes,
    }));
    const targetMm = sizeOverride || (single ? 50 : 100);
    const res =
      format === '3mf'
        ? groupsTo3MF(groups, { targetSizeMm: targetMm, label: `${X.id}-${suffix}` })
        : meshesToBinarySTL(groups, { targetSizeMm: targetMm, label: `${X.id}-${suffix}` });
    format === '3mf' ? download3MF(res.buffer, fname) : downloadSTL(res.buffer, fname);
    const extra = format === '3mf' ? `, ${res.colours} colours` : '';
    note.textContent = `Saved ${fname} (${res.sizeMm.map((v) => Math.round(v)).join(' × ')} mm, ${res.triangles.toLocaleString()} tris${extra}).`;
  } catch (err) {
    note.textContent = 'Export failed: ' + err.message;
  }
}

$('stlPiece').onclick = () => runPrintExport('stl', true);
$('stlModel').onclick = () => runPrintExport('stl', false);
$('mfModel').onclick = () => runPrintExport('3mf', false);
$('edit').onclick = () => edit(true);
$('back').onclick = () => edit(false);

let dn = null;
$('gl').addEventListener('pointerdown', (e) => (dn = [e.clientX, e.clientY]));
$('gl').addEventListener('pointerup', (e) => {
  if (!dn || dist(dn, [e.clientX, e.clientY]) > 5 || !ren) return;
  const s = pos(e, $('gl'));
  const r = new THREE.Raycaster();
  r.setFromCamera(new THREE.Vector2((s[0] / W) * 2 - 1, 1 - (s[1] / Hh) * 2), cam);
  const h = r
    .intersectObjects(P.filter((p) => p.on).map((p) => p.m))
    .find((x) => !pick || x.object.material.opacity !== 0.06)?.object.userData.p;
  pick = h && h !== pick ? h : null;
  apply();
  panel();
});

$('gl').addEventListener('keydown', (e) => {
  const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
  if (!k || !ren) return;
  e.preventDefault();
  const s = new THREE.Spherical();
  const q = new THREE.Quaternion().setFromUnitVectors(cam.up, new THREE.Vector3(0, 1, 0));
  const v = cam.position.clone().applyQuaternion(q);
  s.setFromVector3(v);
  s.theta += k[0];
  s.phi = Math.max(0.05, Math.min(3.09, s.phi + k[1]));
  cam.position.copy(v.setFromSpherical(s).applyQuaternion(q.invert()));
  ctl.update();
  draw();
});

function start() {
  let o = null;
  try {
    o = JSON.parse(localStorage.getItem('shapes-that-fit'));
  } catch {}
  if (o?.S && B[o.S.base] && Object.keys(B).every((k) => o.S.shapes?.[k]?.pts)) S = o.S;
  if (o?.X && ITEM[o.X.id]) X = o.X;
  try {
    gl();
    $('msg').hidden = true;
  } catch {
    ren = null;
    $('msg').textContent = 'The 3D view could not start. It needs WebGL. The Escher tile editor still works.';
  }
  if (location.hash) applyHash(location.hash);
  else go(X.id);
  size();
  const ro = new ResizeObserver(size);
  ro.observe($('stage'));
}

start();
