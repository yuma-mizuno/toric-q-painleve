# Toric $q$-Painlevé Catalogue

Interactive web catalogue of totally positive weighted toric seed mutation classes and their associated degree-$1$ toric $q$-connections, boundary cycles, lattices, and Newton polygons.

Live site: https://yuma-mizuno.github.io/toric-q-painleve/

## Data Reproducibility (Python >= 3.10, Standard Library Only)

All web catalogue data (`public/data/catalogue.json` and `public/data/matrices-g*.json`) is deterministically generated from the seed registry `data/seeds.csv` using Python's standard library only:

```bash
python scripts/build_data.py
```

- `data/seeds.csv` — canonical representative registry (`genus,number,seed`)
- `scripts/lattice.py` — marked Picard lattice, boundary cycles, exceptional curves, Dynkin root systems, and Gram matrices
- `scripts/numbering.py` — persistent genus-agnostic class numbering with per-genus zero-padding width (2 digits for $g=1,2$; 3 for $g=3,4$; 4 for $g=5,6,7$; expanding automatically to 5+ digits if needed)
- `scripts/enumerate_seeds.py` — finite reduced-marking / boundary-cycle enumeration and toric-model representative construction for any genus $g \ge 2$ (`python scripts/enumerate_seeds.py 6 7`)
- `scripts/build_data.py` — recomputes all invariants with assertions enabled and emits `public/data/*.json` for every genus present in `data/seeds.csv`

## Frontend Development & Build

```bash
npm install
npm run dev
npm run build
```

Pushes to `main` automatically build and deploy `dist/` to GitHub Pages via `.github/workflows/deploy.yml`.
