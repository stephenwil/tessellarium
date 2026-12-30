// Pentagon with corners A..E (counter-clockwise), sides a=EA b=AB c=BC d=CD e=DE.
// x = [A, B, C, D, E in degrees, a, b, c, d, e]
import PD from './pentagons-data.json';

export { PD };

export const PENT = {
  1: { r: [[0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 180]], s: [100, 115, 65, 130, 130, 1, 1.25, 0.9, 1, 1], sl: ['A', 'B', 'D', 'a', 'c'], k: 2 },
  2: { r: [[0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 180], [0, 0, 0, 0, 0, 0, 0, 1, 0, -1, 0]], s: [125, 100, 125, 80, 110, 1, 1.2, 1, 1.2, 1], sl: ['A', 'B', 'C', 'c'], k: 4 },
  3: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 120], [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 120], [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 120], [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, -1, 1, 0]], s: [120, 101, 120, 120, 79, 1.1, 1.1, 0.45, 1.2, 0.75], sl: ['B'], k: 3 },
  4: { r: [[0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 90], [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 90], [0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0]], s: [125, 90, 120, 90, 115, 0.8, 1, 1, 1.1, 1.1], sl: ['A', 'b'], k: 4 },
  5: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 60], [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 120], [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0]], s: [60, 110, 130, 120, 120, 1.5, 1.5, 0.8, 0.7, 0.7], sl: ['B', 'a'], k: 6 },
  6: { r: [[0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 180], [0, 2, 0, 0, -1, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0], [0, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0], [0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0]], s: [130, 65, 110, 115, 130, 1, 1.6, 1.6, 1, 1], sl: ['B'], k: 4 },
  7: { r: [[0, 1, 0, 0, 2, 0, 0, 0, 0, 0, 360], [0, 0, 2, 1, 0, 0, 0, 0, 0, 0, 360], [0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, -1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0]], s: [85, 90, 140, 85, 135, 1.4, 1, 1, 1, 1], sl: ['B'], k: 8 },
  8: { r: [[0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 360], [0, 0, 0, 1, 2, 0, 0, 0, 0, 0, 360], [0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, -1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0]], s: [90, 140, 80, 100, 130, 1.3, 1, 1, 1, 1], sl: ['C'], k: 8 },
  9: { r: [[2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 360], [0, 0, 0, 1, 2, 0, 0, 0, 0, 0, 360], [0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, -1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0]], s: [140, 90, 80, 100, 130, 0.7, 1, 1, 1, 1], sl: ['C'], k: 8 },
  10: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90], [0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 180], [0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 360], [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 1, 0, -1, 0, -1, 0]], s: [90, 95, 132, 138, 85, 1.4, 1.4, 0.7, 0.9, 0.7], sl: ['B'], k: 6 },
  11: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90], [0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 360], [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 180], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0], [0, 0, 0, 0, 0, 2, 0, 1, -1, 0, 0]], s: [90, 145, 70, 125, 110, 0.6, 1.4, 0.4, 1.5, 1.5], sl: ['B'], k: 8 },
  12: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90], [0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 360], [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 180], [0, 0, 0, 0, 0, 2, 0, 0, -1, 0, 0], [0, 0, 0, 0, 0, 2, 0, -1, 0, -1, 0]], s: [90, 145, 70, 125, 110, 0.8, 1.4, 0.8, 1.6, 0.8], sl: ['B'], k: 8 },
  13: { r: [[0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 90], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 90], [2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 360], [0, 0, 0, 0, 0, 2, 0, 0, -1, 0, 0], [0, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0]], s: [125, 90, 125, 110, 90, 0.8, 1.4, 1, 1.6, 0.8], sl: ['A'], k: 8 },
  14: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90], [0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 360], [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 180], [0, 0, 0, 0, 0, 2, 0, 0, -1, 0, 0], [0, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 0]], s: [90, 145.34, 69.32, 124.66, 110.68, 0.7, 1.9, 0.7, 1.4, 1.4], sl: [], k: 6 },
  15: { r: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 150], [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 60], [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 135], [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 105], [0, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0], [0, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0], [0, 0, 0, 0, 0, 2, -1, 0, 0, 0, 0]], s: [150, 60, 135, 105, 90, 0.8, 1.6, 0.8, 1.55, 0.8], sl: [], k: 12 },
};

export const PM = {
  1: ['Karl Reinhardt', 1918, 'B + C = 180°'],
  2: ['Karl Reinhardt', 1918, 'c = e, B + D = 180°'],
  3: ['Karl Reinhardt', 1918, 'a = b, d = c + e, A = C = D = 120°'],
  4: ['Karl Reinhardt', 1918, 'b = c, d = e, B = D = 90°'],
  5: ['Karl Reinhardt', 1918, 'a = b, d = e, A = 60°, D = 120°'],
  6: ['Richard Kershner', 1968, 'a = d = e, b = c, B + D = 180°, 2B = E'],
  7: ['Richard Kershner', 1968, 'b = c = d = e, B + 2E = 360°, 2C + D = 360°'],
  8: ['Richard Kershner', 1968, 'b = c = d = e, 2B + C = 360°, D + 2E = 360°'],
  9: ['Marjorie Rice', '1976–77', 'b = c = d = e, 2A + C = 360°, D + 2E = 360°'],
  10: ['Richard James', 1975, 'a = b = c + e, A = 90°, B + E = 180°, B + 2C = 360°'],
  11: ['Marjorie Rice', '1976–77', '2a + c = d = e, A = 90°, 2B + C = 360°, C + E = 180°'],
  12: ['Marjorie Rice', '1976–77', '2a = d = c + e, A = 90°, 2B + C = 360°, C + E = 180°'],
  13: ['Marjorie Rice', '1976–77', 'd = 2a = 2e, B = E = 90°, 2A + D = 360°'],
  14: ['Rolf Stein', 1985, '2a = 2c = d = e, A = 90°, 2B + C = 360°, C + E = 180°'],
  15: ['Mann, McLoud-Mann and Von Derau', 2015, 'a = c = e, b = 2a, A = 150°, B = 60°, C = 135°, D = 105°'],
};

export const PT = {
  1: 'The loosest rule of all: two sides must be parallel. Slide any of the five controls and it still tiles. Its simplest pattern is just two tiles, one the upside-down twin of the other.',
  2: 'Two equal sides and two corners that add up to a straight line. Mirror-image tiles take turns with the originals.',
  3: 'Three pentagons spin around a point to make a hexagon, and the hexagons then tile like honeycomb.',
  4: 'Two right angles let four tiles turn around a point. The Cairo street paving is a special case of this type.',
  5: 'Six tiles swirl around each 60° corner like petals.',
  6: 'The first new type in 50 years. Richard Kershner then claimed his list of eight was complete, without publishing the proof.',
  7: 'Four equal sides. Eight tiles, half of them flipped, have to be placed before the pattern repeats.',
  8: 'Four equal sides again, but the corners meet in a different way from type 7.',
  9: 'Found by Marjorie Rice, who had taken only one year of maths in high school. She invented her own notation and worked in secret at the kitchen counter.',
  10: 'Richard James, a programmer, found this after reading in Scientific American that the list was already complete. Its right-angled tiles group into strips.',
  11: 'Another by Marjorie Rice. Corners land partway along a neighbour’s side, which makes these patterns harder to spot.',
  12: 'A close relative of type 11, with a different rule for the side lengths.',
  13: 'Marjorie Rice’s last type, with two right angles and one side twice as long as two others.',
  14: 'There is only one shape like this. Its angles are fixed at awkward values such as 145.34°, so there is nothing to slide.',
  15: 'Found by a computer search, 30 years after the previous one. It is a single fixed shape, and twelve tiles must be placed before the pattern repeats.',
};

export const PK = 'ABCDEabcde';

// corners from x: A at origin, then B along b, C along c, D along d, E along e
export function pcorn(x) {
  let t = 0;
  let p = [0, 0];
  const o = [p];
  for (const [s, a] of [[6, 1], [7, 2], [8, 3], [9, 4]]) {
    p = [p[0] + x[s] * Math.cos(t), p[1] + x[s] * Math.sin(t)];
    o.push(p);
    t += Math.PI - (x[a] * Math.PI) / 180;
  }
  return o.concat([[p[0] + x[5] * Math.cos(t), p[1] + x[5] * Math.sin(t)]]);
}

// Levenberg-Marquardt: rules + closing up + size 5 + held slider values
export function psolve(T, hold = {}, seed = T.s) {
  let x = [...seed];
  const eq = [...T.r, [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 540], [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 5]];
  for (const k in hold) eq.push([...PK].map((c) => (c === k ? 1 : 0)).concat(hold[k]));
  const res = (v) => {
    const q = pcorn(v);
    return [
      ...eq.map((r) => {
        let s = -r[10];
        for (let i = 0; i < 10; i++) s += r[i] * v[i];
        return r.slice(0, 5).some((u) => u) ? s / 50 : s;
      }),
      q[5][0],
      q[5][1],
    ];
  };
  let R = res(x);
  let E = R.reduce((s, v) => s + v * v, 0);
  let L = 1e-3;
  for (let n = 0; n < 200 && E > 1e-24; n++) {
    const J = [];
    for (let i = 0; i < 10; i++) {
      const h = i < 5 ? 1e-4 : 1e-6;
      const y = [...x];
      y[i] += h;
      const z = [...x];
      z[i] -= h;
      const a = res(y);
      const b = res(z);
      J.push(a.map((v, k) => ((v - b[k]) / 2 / h) * (i < 5 ? 50 : 1)));
    }
    const M = J.map((a, i) => [
      ...J.map((b, j) => a.reduce((s, v, k) => s + v * b[k], 0) + (i === j ? L : 0)),
      -a.reduce((s, v, k) => s + v * R[k], 0),
    ]);
    for (let i = 0; i < 10; i++) {
      let p = i;
      for (let j = i; j < 10; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
      [M[i], M[p]] = [M[p], M[i]];
      for (let j = 0; j < 10; j++) {
        if (j !== i) {
          const f = M[j][i] / M[i][i];
          for (let k = i; k < 11; k++) M[j][k] -= f * M[i][k];
        }
      }
    }
    const y = x.map((v, i) => v + (M[i][10] / M[i][i]) * (i < 5 ? 50 : 1));
    const S = res(y);
    const F = S.reduce((s, v) => s + v * v, 0);
    if (F < E) {
      x = y;
      R = S;
      E = F;
      L = Math.max(L / 10, 1e-13);
    } else {
      L *= 10;
      if (L > 1e6) break;
    }
  }
  return E < 1e-13 && x.slice(0, 5).every((v) => v > 15 && v < 179) && x.slice(5).every((v) => v > 0.08) ? x : null;
}

export const pmul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export const pap = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];

export function pput(Q, v, th, mc, mir) {
  const b = mir ? Q.map((p) => [p[0], -p[1]]) : Q;
  const o = b[mc];
  const n = b[(mc + (mir ? 4 : 1)) % 5];
  const r = th - Math.atan2(n[1] - o[1], n[0] - o[0]);
  const c = Math.cos(r);
  const s = Math.sin(r);
  const m = mir ? [c, s, s, -c, 0, 0] : [c, s, -s, c, 0, 0];
  const w = pap(m, Q[mc]);
  m[4] = v[0] - w[0];
  m[5] = v[1] - w[1];
  return m;
}

export const pdir = (Q, m, e, sg) => {
  const a = pap(m, Q[e]);
  const b = pap(m, Q[(e + 1) % 5]);
  return Math.atan2((b[1] - a[1]) * sg, (b[0] - a[0]) * sg);
};

export function pblock(Q, rec) {
  const A = [[1, 0, 0, 1, 0, 0]];
  for (const [p, pc, q, e, sg, mc, mir] of rec.a) {
    A.push(pput(Q, pap(A[p], Q[pc]), pdir(Q, A[q], e, sg), mc, mir));
  }
  const t = rec.t.map(([i, j]) => [A[j][4] - A[i][4], A[j][5] - A[i][5]]);
  const B = [A[0]];
  for (const [p, pc, q, e, sg, mc, mir, m, n] of rec.b) {
    const v = pap(B[p], Q[pc]);
    v[0] += m * t[0][0] + n * t[1][0];
    v[1] += m * t[0][1] + n * t[1][1];
    B.push(pput(Q, v, pdir(Q, B[q], e, sg), mc, mir));
  }
  return { B, t };
}
