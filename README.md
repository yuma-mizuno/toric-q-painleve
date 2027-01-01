# Toric $q$-Painlevé Catalogue

Interactive web catalogue of totally positive weighted toric seed mutation classes and their associated degree-$1$ toric $q$-connections, boundary cycles, lattices, and Newton polygons.

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

The built static site is emitted to `dist/` and deployed automatically via `.github/workflows/deploy.yml` to GitHub Pages on pushes to `main`.
