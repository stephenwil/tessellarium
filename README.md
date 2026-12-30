<p align="center">
  <img src="public/icon.svg" alt="Tessellarium logo" width="112" height="112">
</p>

<h1 align="center">Tessellarium</h1>

<p align="center">
  An installable, 100% offline 3D Progressive Web App for exploring tessellations, metal crystal structures, minimal surfaces, Escher tiles, all 17 wallpaper groups, and all 15 convex pentagon tilings — with built-in 3D-printable STL &amp; multicolour 3MF export.
</p>

<p align="center">
  <a href="https://stephenwil.github.io/tessellarium/"><strong>Open Live App</strong></a> ·
  <a href="https://stephenwil.github.io/tessellarium/wallpaper.html">17 Wallpaper Groups</a> ·
  <a href="https://stephenwil.github.io/tessellarium/pentagons.html">15 Convex Pentagons</a> ·
  <a href="ROADMAP.md">Roadmap &amp; Labs</a>
</p>

## What's Inside

- **50 interactive 3D models** across Shapes, Materials, Patterns, and all 15 convex Pentagon tilings:
  - **Aperiodic & 3D quasicrystals:** Hat → Turtle → Spectre continuous morph (`Tile(a, b)`), chiral Spectre, Penrose rhombs, and 3D Ammann–Kramer icosahedral Quasicrystal.
  - **Metals, alloys & physics:** Copper (FCC), Magnesium (HCP), Iron (BCC), Steel BCC ↔ FCC temperature & martensite quench, **Alloy Mixer Lab** (Brass FCC→BCC, Bronze bond-strain heat map, 304 Stainless), **Nitinol Shape-Memory Lab**, animated **Dislocation slip** (pure vs. alloy-pinned), **Water Ice Polymorphs (`Ice Ih` ↔ `Ice VII`)**, Diamond, Graphite, Table salt, Perovskite, Metal grains, Weaire–Phelan foam, and the minimal-surface trio (**Gyroid**, **Schwarz P**, **Schwarz D**).
- **Live Electron / X-Ray Diffraction Scope:** real-time 2D reciprocal-space pattern projected along your current 3D camera axis — revealing 4/6-fold Bragg peaks on metals, diffuse halos on disordered Voronoi cells, and forbidden 10-fold rings on Penrose & 3D Quasicrystals.
- **3D Print Studio (STL & Multicolour 3MF):**
  - Export single pieces or full models in binary **STL** or **multicolour `.3mf`** (separate colour objects + `<basematerials>` for OrcaSlicer, Bambu Studio, PrusaSlicer, and Flashforge AD5X).
  - Configurable size (mm), flat-tile thickness, inward clearance gap (`0.00–0.50 mm`), 45° chamfer bevels, and an optional matching rounded-corner **puzzle tray**.
  - Watertight thickened solid export for Gyroid, Schwarz P, and Schwarz D minimal surfaces.
- **Escher Tile Editor:** 5 symmetry rules, freehand drawing, animated moves, 3D extrusion, and 50 mm SVG/STL export.
- **17 Wallpaper Groups Studio:** live symmetry drawing pad for all 17 crystallographic groups proved by Fedorov (1891), with unit-cell guides, surprise patterns, and PNG/SVG export.
- **15 Convex Pentagons Guide:** offline illustrated guide with direct links into each type's live 3D constraint-solving slider model.
- **Interactive Guided Stories:** 4 step-by-step tours (*From oranges to steel*, *Patterns that never repeat*, *The century-long pentagon hunt*, *How nature fills space*).
- **Save & Share:** save named custom Escher tiles, Pentagon slider shapes, and Hat morphs on-device or share them via URL hash.

## Development & Self-Hosting

```bash
npm install
npm run dev      # dev server bound to 0.0.0.0
npm run build    # production offline PWA build into dist/
npm run preview  # serve production dist/ on 0.0.0.0:4173
```

Because `vite.config.js` uses `base: './'`, `dist/` deploys cleanly to GitHub Pages (`.github/workflows/deploy-pages.yml`), Cloudflare Pages, Netlify, or any HTTPS static host. See [ROADMAP.md](ROADMAP.md) for upcoming Metal Alloy Labs, Real-Life Structure Labs, and diffraction tools.
