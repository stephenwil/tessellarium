# Tessellarium Roadmap & Lab Ideas

A living plan for turning **Tessellarium** into a hands-on observatory and interactive lab for how patterns, crystals, alloys, and biological structures fill space in 2D and 3D.

---

## Phase 1 — Metal Alloy & Metallurgy Labs

Interactive physics-driven crystal labs where you mix elements, apply heat or stress, and watch the atomic lattice respond in real time.

### 1. Alloy Mixer Lab (Substitutional vs. Interstitial)
- **Mix real metals with a composition slider:**
  - **Brass (Cu–Zn):** slide from pure FCC copper through α-brass into ordered BCC **β-brass** around 45–50% zinc, seeing why atomic-radius mismatch (*Hume–Rothery rules*) triggers a crystal-structure switch.
  - **Bronze (Cu–Sn):** oversized tin atoms distort the copper lattice, raising resistance to slip (solid-solution strengthening).
  - **Stainless Steel (Fe–Cr–Ni 304):** watch nickel stabilize FCC austenite all the way down to room temperature (explaining why 304 stainless is non-magnetic and ductile, unlike ferritic BCC steel!).
- **Strain-field heat map toggle:** colour each atom by local bond strain so you can literally see the stress halo around a solute atom.

### 2. Shape-Memory Alloy Lab (Nitinol, NiTi)
- **Twinned Martensite ↔ Cubic Austenite (B2):**
  - Cool Nitinol below its transformation temperature, drag a **Bend / Shear** slider to detwin the zigzag martensite variants, then click **Heat** and watch the crystal snap straight back to its original ordered cubic shape.

### 3. Jet-Engine Superalloy & Precipitate Hardening Lab
- **Nickel γ / γ′ (Ni₃Al) cuboids:** ordered L1₂ precipitates embedded coherently inside an FCC nickel matrix.
- **Dislocation bow-out (Orowan looping):** animate a dislocation line bowing around precipitates vs. cutting through them — showing why single-crystal turbine blades survive 1,000 °C without creeping.

### 4. Grain Boundaries, Work Hardening & Annealing Lab
- **Interactive polycrystal:** Voronoi metal grains each filled with tilted atomic rows.
- **Hall–Petch slider (grain size):** shrink grains to watch dislocations pile up at boundaries (making the metal stronger), then turn up **Anneal temperature** to watch small grains merge and recrystallise.

### 5. Cooling-Rate Lab: Crystal vs. Bulk Metallic Glass
- **Slow cool vs. ultra-fast splat quench:**
  - Slow cooling snaps atoms into clean FCC/BCC order.
  - Ultra-fast cooling freezes the melt into an amorphous **metallic glass** packed with frustrated icosahedral clusters — directly linking back to the **Five tetrahedra (7.4° gap)** near-miss model already in Tessellarium.

---

## Phase 2 — Real-Life Nature, Chemistry & Architecture Structures

### 6. Water Ice Polymorphs (`Ice Ih`, `Ice Ic`, `Ice VII`)
- **Why ice floats:** open hexagonal hydrogen-bonded cages (`Ice Ih`) with huge empty channels compared to packed spheres.
- **Pressure slider:** squeeze `Ice Ih` into dense, interpenetrating cubic **`Ice VII`** (two independent diamond-like water lattices threaded through each other without touching — found inside deep ocean worlds and diamonds!).

### 7. Porous Frameworks: Zeolites & MOFs (Molecular Sieves)
- **Sodalite / Zeolite A & MOF-5 cages:** open 3D polyhedral frameworks built from truncated octahedra connected by bridges, with an interactive **Guest molecule** toggle (CO₂ / H₂O / CH₄) showing size-selective trapping for carbon capture and water harvesting.

### 8. Viral Capsids & Geodesic Domes (Goldberg Polyhedra)
- **Caspar–Klug T-number slider (`T = 1, 3, 4, 7, 12…`):** tile a sphere with hexagons plus *exactly 12 pentagons* (Euler's formula in action!).
- Covers **Buckminsterfullerene (`C₆₀`)**, soccer balls, **geodesic domes**, and icosahedral viruses like poliovirus and bacteriophages.

### 9. Natural Photonic Crystals & Biominerals
- **Precious Opal:** close-packed silica nanospheres whose spacing diffracts light into rainbow structural colour (with a sphere-diameter → reflected-wavelength slider).
- **Nacre (Mother-of-Pearl):** microscopic brick-and-mortar aragonite platelets with organic mortar showing how crack deflection makes seashells 3,000× tougher than plain chalk.
- **Butterfly Wing Scales & Beetle Shells:** chiral gyroid and Schwarz D photonic lattices.

### 10. Mechanical Metamaterials & Origami Lattices
- **Auxetic honeycombs:** re-entrant tiles with negative Poisson's ratio — pull them horizontally and watch them *expand* vertically!
- **Miura-ori space-telescope folding:** rigid-panel tessellation with a single fold slider from flat sheet to compact launch packet.
- **Kelvin & Octet-truss ultralight struts:** wireframe strut mode for 3D-printing ultra-stiff lightweight blocks.

---

## Phase 3 — Scientific Instruments & Analysis Tools

- **Live Diffraction Pattern (XRD / Electron Diffraction):** real-time 2D reciprocal-lattice / FFT spot panel beside the 3D viewport — watch 4-fold/6-fold Bragg spots on Copper and Magnesium, diffuse rings on Metallic Glass, and the "forbidden" 10-fold rings on the 3D Quasicrystal!
- **Miller Indices & Slip-Plane Slicer:** pick `(100)`, `(110)`, or `(111)` crystallographic planes to slice any metal crystal and inspect atomic density on that exact face.
- **Unit Cell & Packing Inspector:** highlight a single primitive/conventional unit cell, show coordination polyhedra (Voronoi / Wigner–Seitz cell around one atom), and measure exact void space.

---

## Phase 4 — 3D Print Lab v2 (Maker & AD5X Upgrades)

- **Embedded Magnet Pockets:** optional underside/edge pockets (e.g. 6 × 2 mm neodymium magnets) in flat tiles and 3D space-fillers (truncated octahedra, rhombic dodecahedra, Ammann rhombohedra) so printed sets snap together satisfyingly.
- **Coaster & Trivet Generator:** clip any Escher, Spectre, Hat, Penrose, Wallpaper, or Pentagon tiling into a circular or hexagonal multicolour `.3mf` coaster with optional cork recess and raised rim.
- **Interlocking 3D Puzzle Joints:** add subtle tapered pegs/grooves to space-filling solids and viral capsid panels for snap-fit assembly.
- **Print-plate Auto-Arranger:** lay out a full set of N tiles neatly on a configurable bed size (e.g., 220 × 220 mm) with custom colour assignments per filament slot.
