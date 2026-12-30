# Shapes that fit

An installable, 100% offline 3D Progressive Web App (PWA) for exploring tessellations, regular & semi-regular solids, metal crystals, phase transitions, dislocations, minimal surfaces, Escher tiles, all 17 wallpaper symmetry groups, and all 15 convex pentagon tilings.

**Live app:** https://stephenwil.github.io/shapes-that-fit/
- **17 Wallpaper Groups Studio:** https://stephenwil.github.io/shapes-that-fit/wallpaper.html
- **15 Convex Pentagons Guide:** https://stephenwil.github.io/shapes-that-fit/pentagons.html

## Features

- **47 interactive 3D models** across Shapes, Materials, Patterns, and all 15 convex Pentagon tilings:
  - **Aperiodic & 3D quasicrystals:** Hat → Turtle → Spectre continuous morph (`Tile(a, b)`), chiral Spectre, Penrose rhombs, and 3D Ammann–Kramer icosahedral Quasicrystal.
  - **Metals & physics:** Copper (FCC), Magnesium (HCP), Iron (BCC), Steel BCC ↔ FCC temperature & martensite quench, animated Dislocation slip (pure vs. alloy-pinned), Diamond, Graphite, Salt, Perovskite, Metal grains, Weaire–Phelan foam, and the minimal-surface trio (**Gyroid**, **Schwarz P**, **Schwarz D**).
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

Because `vite.config.js` uses `base: './'`, the built `dist/` folder deploys cleanly to GitHub Pages (`.github/workflows/deploy-pages.yml`), Cloudflare Pages, Netlify, or any HTTPS static host.
