// Phase 1 & 2 Labs:
// 1. Alloy Mixer Lab (Brass Cu-Zn, Bronze Cu-Sn, 304 Stainless Fe-Cr-Ni) + bond-strain heat map
// 2. Nitinol Shape-Memory Alloy Lab (Twinned/Detwinned Martensite <-> Cubic B2 Austenite)
// 3. Water Ice Polymorphs Lab (Open hexagonal Ice Ih <-> Interpenetrating cubic Ice VII)

const H = Math.sqrt(3) / 2;

// Deterministic hash in [0, 1)
const rnd = (...k) => {
  let h = 2166136261;
  for (const c of k) h = Math.imul(h ^ (c + 1000), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// =========================================================================
// 1. Alloy Mixer Lab (Substitutional Alloys + Hume-Rothery Lattice Strain)
// =========================================================================
export const ALLOYS = {
  brass: {
    name: 'Brass (Cu–Zn)',
    host: 'Cu',
    solute: 'Zn',
    maxPct: 50,
    defaultPct: 30,
    hostR: 0.353, // 128 pm normalized
    soluteR: 0.370, // 134 pm (+4.7% size mismatch)
    hostCol: '#d9764a', // copper
    soluteCol: '#9eb6d4', // zinc
    switchPct: 42, // FCC alpha-brass -> ordered BCC beta-brass
    describe: (pct) =>
      pct >= 42
        ? { phase: 'β-Brass (ordered BCC)', note: `At ${pct}% Zn, electron density tips copper’s FCC grid into stiffer body-centred cubic (CsCl order).` }
        : { phase: 'α-Brass (FCC solid solution)', note: `At ${pct}% Zn, zinc atoms substitute randomly into copper’s FCC lattice, strengthening it while staying ductile.` },
  },
  bronze: {
    name: 'Bronze (Cu–Sn)',
    host: 'Cu',
    solute: 'Sn',
    maxPct: 16,
    defaultPct: 10,
    hostR: 0.353, // 128 pm
    soluteR: 0.402, // 145 pm (+13.3% huge size mismatch!)
    hostCol: '#d9764a',
    soluteCol: '#d6dee8', // tin
    switchPct: 999,
    describe: (pct) => ({
      phase: pct === 0 ? 'Pure Copper (FCC)' : 'α-Bronze (strained FCC)',
      note: `Tin atoms are 13% wider than copper, pushing neighbours outward and locking dislocations — why bronze is far harder than copper.`,
    }),
  },
  stainless: {
    name: '304 Stainless (Fe–Cr–Ni)',
    host: 'Fe',
    solute: 'Ni',
    maxPct: 14,
    defaultPct: 9,
    hostR: 0.353, // Fe 126 pm
    soluteR: 0.348, // Ni 124 pm
    hostCol: '#9aa4b8', // iron
    soluteCol: '#ffd98a', // nickel (plus 18% Cr in cool teal!)
    thirdCol: '#69c9b4', // chromium (18%)
    switchPct: 8, // <8% Ni: magnetic BCC ferritic; >=8% Ni: non-magnetic FCC austenitic!
    describe: (pct) =>
      pct >= 8
        ? { phase: 'Austenitic 304 (FCC, non-magnetic)', note: `${pct}% Ni + 18% Cr stabilises FCC austenite at room temperature — tough, weldable, and non-magnetic.` }
        : { phase: 'Ferritic Stainless (BCC, magnetic)', note: `With ${pct}% Ni (< 8%), iron stays BCC at room temperature — corrosion-resistant (18% Cr) and magnetic.` },
  },
};

// Map strain scalar [0..1] to 6 discrete heat-map palette slots
export const STRAIN_COLORS = ['#3b6fe8', '#52b8f0', '#63d69f', '#ffe27a', '#ff8c42', '#ff3b5c'];

export function alloyAtoms(n, kind = 'brass', pct = 30, strainView = false) {
  const spec = ALLOYS[kind] || ALLOYS.brass;
  const isBcc =
    (kind === 'brass' && pct >= spec.switchPct) ||
    (kind === 'stainless' && pct < spec.switchPct);

  const basis = isBcc
    ? [[0, 0, 0], [0.5, 0.5, 0.5]]
    : [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]];
  const scale = isBcc ? 1.0 : 1.0;
  const baseR = isBcc ? Math.sqrt(3) / 4 : Math.SQRT2 / 4;
  const rRatio = spec.soluteR / spec.hostR;

  const raw = [];
  for (let x = 0; x <= n; x++) {
    for (let y = 0; y <= n; y++) {
      for (let z = 0; z <= n; z++) {
        for (let b = 0; b < basis.length; b++) {
          const p = [(x + basis[b][0]) * scale, (y + basis[b][1]) * scale, (z + basis[b][2]) * scale];
          if (p.some((v) => v > n * scale + 1e-6)) continue;

          let s = 0; // 0=host, 1=solute, 2=Cr (for stainless)
          const u = rnd(x, y, z, b, 7);
          if (kind === 'brass' && isBcc) {
            // Ordered CsCl (B2) beta-brass: corners Cu, body-centers Zn (weighted by pct)
            s = b === 1 ? (u < pct / 50 ? 1 : 0) : (u < Math.max(0, (pct - 50) / 50) ? 1 : 0);
          } else if (kind === 'stainless') {
            if (u < pct / 100) s = 1; // Ni
            else if (u < (pct + 18) / 100) s = 2; // 18% Cr
            else s = 0; // Fe
          } else {
            s = u < pct / 100 ? 1 : 0;
          }

          const rad = s === 1 ? baseR * rRatio : s === 2 ? baseR * 1.03 : baseR;
          raw.push({ p0: p, p: [...p], s, r: rad, strain: 0 });
        }
      }
    }
  }

  // Compute physical elastic displacement around size-mismatched solute atoms (1/r^2 Eshelby strain field)
  const nnDist = isBcc ? Math.sqrt(3) / 2 : Math.SQRT1_2;
  const misfit = Math.abs(rRatio - 1);
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    let dx = 0, dy = 0, dz = 0, strainSum = 0;
    for (let j = 0; j < raw.length; j++) {
      if (i === j) continue;
      const b = raw[j];
      if (b.s === 0 && a.s === 0) continue;
      const vx = a.p0[0] - b.p0[0];
      const vy = a.p0[1] - b.p0[1];
      const vz = a.p0[2] - b.p0[2];
      const d = Math.hypot(vx, vy, vz);
      if (d > nnDist * 1.85 || d < 1e-6) continue;
      const dr = (b.r - baseR) / baseR;
      const push = dr * 0.45 * (nnDist / d) ** 2;
      dx += (vx / d) * push;
      dy += (vy / d) * push;
      dz += (vz / d) * push;
      strainSum += Math.abs(dr) * (nnDist / d) ** 2;
    }
    if (a.s === 1) strainSum += misfit * 2.2;
    else if (a.s === 2) strainSum += 0.08;
    a.p = [a.p0[0] + dx, a.p0[1] + dy, a.p0[2] + dz];
    a.strain = strainSum;
  }

  // Normalize strain to [0..5] colour index for heat map
  const maxStrain = Math.max(0.18, ...raw.map((a) => a.strain));
  return raw.map((a) => {
    const level = Math.min(5, Math.floor((a.strain / maxStrain) * 5.99));
    return {
      p: a.p,
      s: a.s,
      r: a.r,
      c: strainView ? level : a.s,
      l: Math.round(a.p0[2] * 2) % 2,
    };
  });
}

// =========================================================================
// 2. Nitinol Shape-Memory Alloy Lab (NiTi: Martensite <-> Cubic B2 Austenite)
// =========================================================================
export function nitinolAtoms(n, hot = false, bendPct = 0) {
  // Ordered B2 (CsCl) lattice: Ni at corners (0,0,0), Ti at body centers (0.5,0.5,0.5)
  // Cold martensite forms alternating monoclinic twin variants (+/-11 deg shear per band).
  // Bending detwins the variants so they all tilt one way (macroscopic bend ~11 deg!).
  // Heating snaps every band back to 0 deg cubic B2 austenite!
  const nx = [3, 4, 5, 6][n - 1];
  const ny = [2, 2, 3, 3][n - 1];
  const nz = [5, 6, 8, 9][n - 1];
  const maxShear = 0.28; // ~15.6 deg monoclinic tilt (exaggerated slightly for clear visual reading)
  const detwin = bendPct / 100; // 0 = balanced zigzag twins, 1 = fully detwinned (bent!)
  const twinPeriod = 2; // layers per twin band

  // Compute cumulative horizontal shear xShift(z) for each height z
  const xAtZ = (z) => {
    if (hot) return 0;
    // Integrate piecewise slope dz
    const steps = Math.floor(z * 2);
    let x = 0;
    for (let k = 0; k < steps; k++) {
      const band = Math.floor((k * 0.5) / twinPeriod) % 2;
      // Band 0 tilts +maxShear; Band 1 tilts from -maxShear (balanced) -> +maxShear (fully detwinned)
      const slope = band === 0 ? maxShear : maxShear * (-1 + 2 * detwin);
      x += slope * 0.5;
    }
    return x;
  };

  const A = [];
  const rNi = 0.34;
  const rTi = 0.39;
  for (let z = 0; z <= nz; z++) {
    for (let x = 0; x <= nx; x++) {
      for (let y = 0; y <= ny; y++) {
        // Ni atom (corner)
        A.push({
          p: [x + xAtZ(z), y, z],
          s: 0,
          r: rNi,
          c: 0,
          l: Math.floor(z / twinPeriod) % 2,
        });
        // Ti atom (body-center)
        if (x < nx && y < ny && z < nz) {
          A.push({
            p: [x + 0.5 + xAtZ(z + 0.5), y + 0.5, z + 0.5],
            s: 1,
            r: rTi,
            c: 1,
            l: Math.floor((z + 0.5) / twinPeriod) % 2,
          });
        }
      }
    }
  }
  return A;
}

// =========================================================================
// 3. Water Ice Polymorphs (Open Hexagonal Ice Ih <-> Interpenetrating Ice VII)
// =========================================================================
export function icePolymorphInfo(pressureGpa) {
  if (pressureGpa >= 2.0) {
    return {
      name: 'Ice VII (high pressure)',
      density: '1.65 g/cm³ (sinks in water)',
      note: 'Above 2 GPa, pressure forces TWO independent diamond-like ice networks (sky & coral) to thread through each other’s empty space without touching.',
      isHigh: true,
    };
  }
  return {
    name: 'Ice Ih (ordinary hexagonal ice)',
    density: '0.92 g/cm³ (floats on water)',
    note: 'Tetrahedral hydrogen bonds hold water molecules in wide, open hexagonal rings — leaving huge empty channels that make ice less dense than liquid water.',
    isHigh: false,
  };
}

export function iceAtoms(n, pressureGpa = 0) {
  const high = pressureGpa >= 2.0;
  const A = [];

  if (!high) {
    // Ice Ih (wurtzite / hexagonal diamond oxygen sublattice in 60° hex basis):
    // 4 oxygen atoms per hexagonal cell: (0,0,0), (0,0,3/8), (1/3,1/3,1/2), (1/3,1/3,7/8)
    // c/a = sqrt(8/3) ~ 1.633; exact tetrahedral O-O bond length = sqrt(3/8) = 0.6124
    const c = Math.sqrt(8 / 3);
    const basis = [
      [0, 0, 0],
      [0, 0, 3 / 8],
      [1 / 3, 1 / 3, 1 / 2],
      [1 / 3, 1 / 3, 7 / 8],
    ];
    const rO = 0.21;
    const rad = n * 1.15;
    for (let i = -n - 1; i <= n + 1; i++) {
      for (let j = -n - 1; j <= n + 1; j++) {
        for (let k = 0; k < n; k++) {
          for (const [u0, v0, w0] of basis) {
            const u = i + u0;
            const v = j + v0;
            const px = u + v * 0.5;
            const py = v * H;
            const pz = (k + w0) * c;
            if (Math.hypot(px, py) <= rad) {
              A.push({ p: [px, py, pz], s: 0, r: rO, c: 0, l: k % 2, bondMax: 0.64 });
            }
          }
        }
      }
    }
  } else {
    // Ice VII: TWO interpenetrating diamond-cubic oxygen networks!
    // Network A (sky): standard diamond cubic at (0,0,0) + FCC + (+1/4,+1/4,+1/4)
    // Network B (coral): shifted by (+1/2,+1/2,+1/2) — threads right through A's voids!
    const FC = [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]];
    const netA = [...FC, ...FC.map((p) => p.map((v) => v + 0.25))];
    const netB = netA.map((p) => p.map((v) => (v + 0.5) % 1));
    const rO = 0.17;
    const bondMax = (Math.sqrt(3) / 4) * 1.04; // 0.433 * 1.04 -> connects ONLY within same network!
    const m = Math.max(1, n - 1);

    for (let x = 0; x <= m; x++) {
      for (let y = 0; y <= m; y++) {
        for (let z = 0; z <= m; z++) {
          for (const o of netA) {
            const p = [x + o[0], y + o[1], z + o[2]];
            if (p.every((v) => v <= m + 0.51)) A.push({ p, s: 0, r: rO, c: 0, l: 0, bondMax });
          }
          for (const o of netB) {
            const p = [x + o[0], y + o[1], z + o[2]];
            if (p.every((v) => v <= m + 0.51)) A.push({ p, s: 1, r: rO, c: 1, l: 1, bondMax });
          }
        }
      }
    }
  }

  // Prune any unbonded orphan corner atoms so every oxygen sits in a clean bonded cage
  return A.filter((a, i) =>
    A.some((b, j) => j !== i && b.s === a.s && Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) < a.bondMax),
  );
}
