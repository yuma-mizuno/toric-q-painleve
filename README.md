# Toric q-Painlevé Catalogue

[![DOI](https://zenodo.org/badge/github/1520135405.svg)](https://doi.org/10.5281/zenodo.25859330)

Interactive web catalogue of mutation classes of totally positive weighted seeds and their associated toric q-connections, boundary cycles, lattices, and Newton polygons.

Live site: https://yuma-mizuno.github.io/toric-q-painleve/

## Scope (Genera 1–9, 51,680 Mutation Classes)

| Genus g | Mutation classes | Catalogue IDs |
|---:|---:|---|
| 1 | 10 | `1-01` – `1-10` |
| 2 | 57 | `2-01` – `2-57` |
| 3 | 225 | `3-001` – `3-225` |
| 4 | 560 | `4-001` – `4-560` |
| 5 | 1,535 | `5-0001` – `5-1535` |
| 6 | 3,442 | `6-0001` – `6-3442` |
| 7 | 6,743 | `7-0001` – `7-6743` |
| 8 | 13,981 | `8-00001` – `8-13981` |
| 9 | 25,127 | `9-00001` – `9-25127` |
| **Total** | **51,680** | |

## Data Reproducibility (Python >= 3.10, Standard Library Only)

All web catalogue data (`public/data/catalogue-meta.json`, `public/data/catalogue-g*.json`, and `public/data/matrices-g*.json`) is deterministically generated from the seed registry `data/seeds.csv` using Python's standard library only:

```bash
python scripts/build_data.py
python scripts/enumerate_seeds.py --verify
```

- `data/seeds.csv` — canonical representative registry (`genus,number,seed`)
- `scripts/lattice.py` — marked Picard lattice, boundary cycles, exceptional curves, Dynkin root systems, and Gram matrices
- `scripts/numbering.py` — persistent genus-agnostic class numbering with per-genus zero-padding width (2 digits for g = 1, 2; 3 for g = 3, 4; 4 for g = 5, 6, 7; 5 for g = 8, 9; expanding automatically if needed)
- `scripts/enumerate_seeds.py` — finite reduced-marking / boundary-cycle enumeration and toric-model representative construction for any genus g >= 2 (`python scripts/enumerate_seeds.py 8 9`)
- `scripts/build_data.py` — recomputes all invariants with assertions enabled and emits `public/data/*.json` for every genus present in `data/seeds.csv`

## Frontend Development & Build

```bash
npm install
npm run dev
npm run build
```

Pushes to `main` automatically build and deploy `dist/` to GitHub Pages via `.github/workflows/deploy.yml`.

## Citation

Citation metadata is provided in `CITATION.cff` (and via GitHub's "Cite this repository" button).

- Zenodo DOI (all versions): https://doi.org/10.5281/zenodo.25859330

Accompanying paper:
- Yuma Mizuno, *A catalogue of toric data for higher-dimensional q-Painlevé equations* (2026), Hexagon preprint `hexagon:2612.12194v1`, https://hexagonmath.org/2612.12194v1.

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
