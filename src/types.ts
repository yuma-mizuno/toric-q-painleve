export type Vec2 = [number, number];
export type Vec3 = [number, number, number]; // [v1, v2, d]
export type Seed = Vec3[];
export type Mat2 = [number, number, number, number]; // [p, q, r, s] with ps - qr = 1

export interface CatalogueEntry {
  id: string;
  g: number;
  rho: number;
  n: number;
  m: number;
  s: number;
  sq: number[];
  cnt: number[];
  roots: string;
  rkR: number;
  detR: number;
  rkQ: number;
  rkT: number;
  detT: number;
  h: number;
  L: number[];
  Ltex: string;
  seed: Seed;
  disp: Mat2;
}

export interface CatalogueMeta {
  genera: number[];
  total: number;
  counts: Record<string, number>;
  firstId: Record<string, string>;
  lastId: Record<string, string>;
  rhoOptions: Record<string, number[]>;
  rkROptions: Record<string, number[]>;
  indexOptions: Record<string, number[]>;
}

export interface MatrixRecord {
  L: number[];
  C: number[][];
  R_gram: number[][];
  R_basis: number[][];
  simple_roots: number[][];
  Q_gram: number[][];
  T_basis: number[][];
  T_gram: number[][];
}

export type Lang = 'ja' | 'en';
export type Theme = 'light' | 'night';
export type FanMode = 'circle' | 'lattice' | 'uniform';

export type CatalogueSortKey = 'catalogue' | 'rkR' | 'rho' | 'm' | 'n' | 's' | 'detR';
export type CatalogueSortDir = 'asc' | 'desc';

export interface CatalogueListState {
  genus: number | 'ALL';
  query: string;
  rkRFilter: string;
  rhoFilter: string;
  indexFilter: string;
  sortBy: CatalogueSortKey;
  sortDir: CatalogueSortDir;
  viewMode: 'table' | 'grid';
  thumbFanMode: FanMode;
  page: number;
}
