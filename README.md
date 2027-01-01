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
- `scripts/numbering.py` — persistent genus-agnostic class numbering (supports extending to higher genera $g \ge 6$ via `python scripts/numbering.py data/seeds.csv new_seeds.csv out.csv`)
- `scripts/build_data.py` — recomputes all invariants with assertions enabled and emits `public/data/*.json` for every genus present in `data/seeds.csv`

## Frontend Development & Build

```bash
npm install
npm run dev
npm run build
```

Pushes to `main` automatically build and deploy `dist/` to GitHub Pages via `.github/workflows/deploy.yml`.
