// Curated interactive guided tours that animate models, sliders, and camera
export const STORIES = [
  {
    id: 'steel',
    title: 'From oranges to steel',
    subtitle: 'How atomic stacking makes copper soft and quenched steel hard',
    steps: [
      {
        model: 'copper',
        title: 'Packing spheres like oranges',
        body: 'Copper atoms stack in flat, tight layers repeating A, B, C — filling 74% of space, the densest possible packing of equal spheres.',
        opts: { lay: true, cut: 0, spread: 0 },
      },
      {
        model: 'mag',
        title: 'Same density, different bend',
        body: 'Magnesium also fills 74% of space, but its layers repeat A, B, A, B. That tiny change leaves fewer easy slip directions, making it stiffer when cold.',
        opts: { lay: true, cut: 0, spread: 0 },
      },
      {
        model: 'steel',
        title: 'Cool iron leaves little room for carbon',
        body: 'At room temperature iron is body-centred cubic (68% full). Its interstitial cavities are tight, so barely 0.02% carbon can dissolve.',
        extra: { temp: 20, quenched: false },
      },
      {
        model: 'steel',
        title: 'Heat past 912 °C: the Bain shift',
        body: 'Above 912 °C iron stretches into face-centred cubic austenite. The larger octahedral gaps open wide, dissolving over 100× more carbon.',
        extra: { temp: 1000, quenched: false },
      },
      {
        model: 'steel',
        title: 'Quench to trap the carbon',
        body: 'Plunge red-hot steel into water and the carbon has no time to escape. Trapped atoms distort the lattice into strained, super-hard martensite.',
        extra: { temp: 20, quenched: true },
      },
      {
        model: 'dislocation',
        title: 'Why pure metals bend — and alloys resist',
        body: 'Metals bend one ripple at a time via edge dislocations. Try toggling "Pin with alloy atom" to watch a solute atom jam the ripple in place.',
        extra: { glide: 45, pinned: false, play: true },
      },
    ],
  },
  {
    id: 'aperiodic',
    title: 'Patterns that never repeat',
    subtitle: 'From Penrose rhombs to 3D quasicrystals and the 2023 Spectre',
    steps: [
      {
        model: 'penrose',
        title: 'Two tiles, five-fold order',
        body: 'In the 1970s Roger Penrose showed that just two diamonds can force a never-repeating pattern with five-fold symmetry.',
        opts: { spread: 4 },
        front: true,
      },
      {
        model: 'quasicrystal',
        title: 'Forbidden symmetry in 3D metals',
        body: 'In 1982 Dan Shechtman spotted 10-fold symmetry in an aluminium-manganese alloy — a 3D analogue of Penrose rhombs built from prolate and oblate golden rhombohedra.',
        opts: { spread: 14 },
      },
      {
        model: 'hat',
        title: '2022: One tile is enough (The Hat)',
        body: 'Hobbyist David Smith discovered the 13-sided Hat: a single shape that tiles the plane endlessly without ever repeating. Coral tiles are flipped mirror copies.',
        extra: { morph: 0.366 },
        front: true,
      },
      {
        model: 'hat',
        title: 'A whole continuous family',
        body: 'Slide the morph control and every tile locks together cleanly from Chevron through Hat to Turtle — all obeying the exact same aperiodic hierarchy.',
        extra: { morph: 0.634 },
        front: true,
      },
      {
        model: 'spectre',
        title: '2023: The Spectre needs no mirrors',
        body: 'Curve or match the edges of Tile(1,1) and you get the Spectre — a single chiral shape that tiles aperiodically without ever flipping a tile over.',
        opts: { spread: 4 },
        front: true,
      },
    ],
  },
  {
    id: 'pentagons',
    title: 'The century-long pentagon hunt',
    subtitle: 'From 1918 to Marjorie Rice’s kitchen counter to 2017',
    steps: [
      {
        model: 'dodgap',
        title: 'Regular pentagons miss',
        body: 'Regular pentagons have 108° corners, leaving a 36° gap on a floor — and in 3D, three regular dodecahedra leave a 10.3° sliver.',
        opts: { spread: 0 },
      },
      {
        model: 'pent1',
        title: 'Type 1: Reinhardt’s loosest rule (1918)',
        body: 'Squash a pentagon so two sides are parallel (B + C = 180°) and it tiles easily. Slide any of its five controls and it never leaves a gap.',
        front: true,
      },
      {
        model: 'pent4',
        title: 'Type 4: Cairo’s paved streets',
        body: 'With two 90° corners, four pentagons spin neatly around a point — a pattern laid in Cairo’s streets long before mathematicians classified it.',
        front: true,
      },
      {
        model: 'pent9',
        title: 'Marjorie Rice’s secret breakthrough',
        body: 'After reading in Scientific American that the list was closed, Marjorie Rice invented her own notation at home and uncovered four brand-new types.',
        front: true,
      },
      {
        model: 'pent15',
        title: 'Type 15: Closed by computer search',
        body: 'Found in 2015 after a 30-year gap, Type 15 is one fixed shape repeating in blocks of 12. In 2017 Michaël Rao proved no 16th convex pentagon exists.',
        front: true,
      },
    ],
  },
  {
    id: 'nature',
    title: 'How nature fills space',
    subtitle: 'Honeycombs, soap foams, minimal surfaces, and dried mud',
    steps: [
      {
        model: 'hexp',
        title: 'Honeycomb efficiency',
        body: 'Hexagons enclose the most area for the least wall of any equal-area flat tiling — conjectured in antiquity, proved only in 1999.',
        opts: { mess: 0, spread: 6 },
      },
      {
        model: 'truncoct',
        title: 'Lord Kelvin’s 1887 foam',
        body: 'Eight hexagons and six squares pack space with no gaps. Kelvin proposed it as the most wall-efficient equal-volume foam — a record it held for 106 years.',
        opts: { mess: 0, spread: 8 },
      },
      {
        model: 'foam',
        title: 'Weaire–Phelan beat Kelvin by 0.3%',
        body: 'Mixing two irregular cells (12-sided and 14-sided) uses slightly less surface area — the inspiration for Beijing’s Water Cube.',
        opts: { spread: 6 },
      },
      {
        model: 'gyroid',
        title: 'The Gyroid: two endless mazes',
        body: 'Zero straight lines, zero flat patches — one continuous minimal surface dividing space into two intertwined labyrinths, seen in butterfly wings and 3D-print infill.',
        opts: { cut: 0 },
      },
      {
        model: 'schwarzp',
        title: 'Schwarz P & D minimal surfaces',
        body: 'Hermann Schwarz discovered these curved tunnels in 1865. Every point curves equally in opposite directions, balancing surface tension like a soap film.',
        opts: { cut: 0 },
      },
      {
        model: 'mud',
        title: 'Random growth, still gap-free',
        body: 'When mud dries or cells grow from scattered seeds, each claims the space closest to it — a Voronoi tessellation. Slide Irregularity down to recover pure hexagons.',
        opts: { mess: 80 },
        front: true,
      },
    ],
  },
];
