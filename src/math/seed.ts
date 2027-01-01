import type { Mat2, Seed, Vec2 } from '../types';

export function det2(u: Vec2, v: Vec2): number {
  return u[0] * v[1] - u[1] * v[0];
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function gcdList(nums: number[]): number {
  let g = 0;
  for (const n of nums) {
    const a = Math.abs(n);
    if (a === 0) continue;
    g = g === 0 ? a : gcd(g, a);
  }
  return g || 1;
}

export function extGcd(a: number, b: number): [number, number, number] {
  if (b === 0) return [Math.abs(a), a >= 0 ? 1 : -1, 0];
  let oldR = a, r = b;
  let oldS = 1, s = 0;
  let oldT = 0, t = 1;
  while (r !== 0) {
    const q = Math.trunc(oldR / r);
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  if (oldR < 0) return [-oldR, -oldS, -oldT];
  return [oldR, oldS, oldT];
}

export function formatFrac(num: number, den: number): string {
  if (num === 0) return '0';
  const sign = (num < 0) !== (den < 0) ? '-' : '';
  const an = Math.abs(num);
  const ad = Math.abs(den);
  const g = gcd(an, ad);
  const rn = an / g;
  const rd = ad / g;
  return rd === 1 ? `${sign}${rn}` : `${sign}\\frac{${rn}}{${rd}}`;
}

export function formatFracPlain(num: number, den: number): string {
  if (num === 0) return '0';
  const sign = (num < 0) !== (den < 0) ? '-' : '';
  const an = Math.abs(num);
  const ad = Math.abs(den);
  const g = gcd(an, ad);
  const rn = an / g;
  const rd = ad / g;
  return rd === 1 ? `${sign}${rn}` : `${sign}${rn}/${rd}`;
}

export const ID_MAT: Mat2 = [1, 0, 0, 1];
export const STD_CHAR: Vec2 = [1, 0];

export function matDet(m: Mat2): number {
  return m[0] * m[3] - m[1] * m[2];
}

export function mulSL2(A: Mat2, B: Mat2): Mat2 {
  return [
    A[0] * B[0] + A[1] * B[2],
    A[0] * B[1] + A[1] * B[3],
    A[2] * B[0] + A[3] * B[2],
    A[2] * B[1] + A[3] * B[3],
  ];
}

export function invSL2(m: Mat2): Mat2 {
  return [m[3], -m[1], -m[2], m[0]];
}

export function applySL2(seed: Seed, mat: Mat2): Seed {
  const [p, q, r, s] = mat;
  return seed.map(([v1, v2, d]) => [p * v1 + q * v2, r * v1 + s * v2, d]);
}

/** Normalize a nonzero integer vector to a primitive element of M. */
export function normalizePrimitive(p: number, q: number): Vec2 | null {
  if (!Number.isInteger(p) || !Number.isInteger(q)) return null;
  if (p === 0 && q === 0) return null;
  const g = gcd(p, q);
  return [p / g, q / g];
}

/**
 * Transform a character x in base coordinates into displayed coordinates (viewSeed = viewMat * baseSeed):
 * x_view = x_base * viewMat^{-1}, so x_view . (viewMat v) = x_base . v.
 */
export function transformCharToView(charBase: Vec2, viewMat: Mat2): Vec2 {
  const [a, b, c, d] = viewMat;
  // inv(viewMat) = [d, -b; -c, a]
  return [charBase[0] * d - charBase[1] * c, -charBase[0] * b + charBase[1] * a];
}

/**
 * Inverse transform: from a character expressed in displayed coordinates (viewSeed)
 * back to baseSeed coordinates: x_base = x_view * viewMat.
 */
export function transformCharFromView(charView: Vec2, viewMat: Mat2): Vec2 {
  const [a, b, c, d] = viewMat;
  return [charView[0] * a + charView[1] * c, charView[0] * b + charView[1] * d];
}

/**
 * Canonical primitive vertical vector v in N defined by m(v) = det(x, m) for all m in M.
 * For x = (p, q), det((p,q), (m1,m2)) = p*m2 - q*m1 = m(-q, p), hence v = (-q, p).
 */
export function verticalVectorForChar(x: Vec2): Vec2 {
  return [-x[1], x[0]];
}

/**
 * Evaluate a primitive character x in M on a primitive vector v_i in N.
 * When b = x(v_i) = 0, v_i = a_i * v with a_i in {+1, -1} independent of any complement y.
 */
export function evalCharOnVec(vec: Vec2, x: Vec2): {
  b: number;
  side: 'zero' | 'inf' | 'finite';
  verticalA: 1 | -1 | null;
} {
  const b = x[0] * vec[0] + x[1] * vec[1];
  if (b > 0) return { b, side: 'zero', verticalA: null };
  if (b < 0) return { b, side: 'inf', verticalA: null };
  const vVert = verticalVectorForChar(x);
  const verticalA: 1 | -1 = vec[0] === vVert[0] && vec[1] === vVert[1] ? 1 : -1;
  return { b: 0, side: 'finite', verticalA };
}

/**
 * Choose a canonical oriented complement y in M with det(x, y) = 1,
 * shifted by shiftK * x (y' = y0 + k * x).
 * The base complement y0 normalizes max_{b_i > 0} ceil(a_i / b_i) = 0 so A_{y0} has
 * minimal origin pole order while preserving det(x, y) = 1.
 */
export function canonicalComplement(seed: Seed, x: Vec2, shiftK = 0): Vec2 {
  const [p, q] = x;
  const [, s0, negR0] = extGcd(p, q);
  // p*s0 + q*negR0 = 1 => det([p, q; -negR0, s0]) = p*s0 - q*(-negR0) = 1
  const r0 = -negR0;

  let maxCeil = -Infinity;
  for (const [v1, v2] of seed) {
    const b = p * v1 + q * v2;
    if (b > 0) {
      const a0 = r0 * v1 + s0 * v2;
      const val = Math.ceil(a0 / b);
      if (val > maxCeil) maxCeil = val;
    }
  }
  const c0 = maxCeil === -Infinity ? 0 : -maxCeil;
  const c = c0 + shiftK;
  return [r0 + c * p, s0 + c * q];
}

/** Build the SL2(Z) matrix sending v_i -> (x(v_i), y(v_i)) = (b_i, a_i). */
export function matFromCharAndComplement(x: Vec2, y: Vec2): Mat2 {
  return [x[0], x[1], y[0], y[1]];
}

export function mutateSeed(seed: Seed, k: number): Seed | null {
  const vk = seed[k];
  if (!vk) return null;
  let sumPos = 0;
  for (let i = 0; i < seed.length; i++) {
    const e = det2([seed[i][0], seed[i][1]], [vk[0], vk[1]]);
    if (e > 0) sumPos += e * seed[i][2];
  }
  const dkNew = sumPos - vk[2];
  if (dkNew <= 0) return null;
  return seed.map(([v1, v2, d], i) => {
    if (i === k) return [-v1, -v2, dkNew];
    const e = det2([v1, v2], [vk[0], vk[1]]);
    if (e > 0) return [v1 + e * vk[0], v2 + e * vk[1], d];
    return [v1, v2, d];
  });
}

export function exchangeMatrix(seed: Seed): number[][] {
  return seed.map(([bi, ai]) => seed.map(([bj, aj]) => bi * aj - ai * bj));
}

export interface DirectionGroup {
  b: number;
  a: number;
  angle: number;
  items: Array<{ idx: number; j: number; d: number }>;
  totalWeight: number;
}

export function groupDirections(seed: Seed): DirectionGroup[] {
  const map = new Map<string, DirectionGroup>();
  seed.forEach(([b, a, d], idx) => {
    const key = `${b},${a}`;
    let g = map.get(key);
    if (!g) {
      g = { b, a, angle: Math.atan2(a, b), items: [], totalWeight: 0 };
      map.set(key, g);
    }
    g.items.push({ idx, j: idx + 1, d });
    g.totalWeight += d;
  });
  const list = Array.from(map.values()).sort((u, v) => u.angle - v.angle);
  for (const g of list) {
    g.items.sort((u, v) => v.d - u.d || u.j - v.j);
  }
  return list;
}

export interface PolygonSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  b: number;
  a: number;
  d: number;
  idx: number;
  j: number;
}

export interface PolygonData {
  corners: Vec2[];
  marks: Vec2[];
  segments: PolygonSegment[];
  twoArea: number;
  area: number;
  boundaryLatticePoints: number;
  interiorLatticePoints: number;
  genus: number;
  aspectRatio: number;
}

export function computePolygon(seed: Seed): PolygonData {
  const dirs = groupDirections(seed);
  const corners: Vec2[] = [];
  const marks: Vec2[] = [];
  const segments: PolygonSegment[] = [];
  let x = 0;
  let y = 0;
  let twoArea = 0;
  let boundaryLatticePoints = 0;
  let sumD2 = 0;

  for (const dir of dirs) {
    corners.push([x, y]);
    dir.items.forEach((it, pos) => {
      if (pos > 0) marks.push([x, y]);
      const nx = x + it.d * dir.b;
      const ny = y + it.d * dir.a;
      segments.push({
        x1: x,
        y1: y,
        x2: nx,
        y2: ny,
        b: dir.b,
        a: dir.a,
        d: it.d,
        idx: it.idx,
        j: it.j,
      });
      twoArea += x * ny - y * nx;
      boundaryLatticePoints += it.d;
      sumD2 += it.d * it.d;
      x = nx;
      y = ny;
    });
  }

  const area = Math.abs(twoArea) / 2;
  const interiorLatticePoints = Math.round(area - boundaryLatticePoints / 2 + 1);
  const genus = 1 + (Math.abs(twoArea) - sumD2) / 2;

  let aspectRatio = 1;
  if (corners.length >= 3) {
    const cx = corners.reduce((s, p) => s + p[0], 0) / corners.length;
    const cy = corners.reduce((s, p) => s + p[1], 0) / corners.length;
    let sxx = 0, sxy = 0, syy = 0;
    for (const [px, py] of corners) {
      const dx = px - cx, dy = py - cy;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }
    const tr = sxx + syy;
    const disc = Math.sqrt(Math.max(0, (sxx - syy) ** 2 + 4 * sxy * sxy));
    const l1 = Math.max(1e-9, (tr + disc) / 2);
    const l2 = Math.max(1e-9, (tr - disc) / 2);
    aspectRatio = Math.sqrt(l1 / l2);
  }

  return {
    corners,
    marks,
    segments,
    twoArea: Math.abs(twoArea),
    area,
    boundaryLatticePoints,
    interiorLatticePoints,
    genus,
    aspectRatio,
  };
}

export interface SmoothFanRay {
  b: number;
  a: number;
  s: number;
  centers: Array<{ j: number; d: number }>;
  isEmpty: boolean;
}

/** Minimal smooth toric fan subdivision containing all primitive rays of the seed. */
export function computeSmoothFan(seed: Seed, maxRays = 64): SmoothFanRay[] | null {
  const dirs = groupDirections(seed);
  if (dirs.length < 3) return null;
  const verts: Vec2[] = dirs.map((d) => [d.b, d.a]);

  const rays: Vec2[] = [];
  const pushResolve = (v: Vec2, w: Vec2): boolean => {
    let cur: Vec2 = v;
    for (let guard = 0; guard < maxRays; guard++) {
      rays.push(cur);
      if (rays.length > maxRays) return false;
      const k = det2(cur, w);
      if (k <= 0) return false;
      if (k === 1) return true;
      let nextPt: Vec2 | null = null;
      for (let j = 1; j < k; j++) {
        const nx = j * cur[0] + w[0];
        const ny = j * cur[1] + w[1];
        if (nx % k === 0 && ny % k === 0) {
          nextPt = [nx / k, ny / k];
          break;
        }
      }
      if (!nextPt) return false;
      cur = nextPt;
    }
    return false;
  };

  for (let i = 0; i < verts.length; i++) {
    const ok = pushResolve(verts[i], verts[(i + 1) % verts.length]);
    if (!ok) return null;
  }

  const centerMap = new Map<string, Array<{ j: number; d: number }>>();
  seed.forEach(([b, a, d], idx) => {
    const k = `${b},${a}`;
    const arr = centerMap.get(k) || [];
    arr.push({ j: idx + 1, d });
    centerMap.set(k, arr);
  });

  return rays.map((r, i) => {
    const prev = rays[(i - 1 + rays.length) % rays.length];
    const next = rays[(i + 1) % rays.length];
    const centers = centerMap.get(`${r[0]},${r[1]}`) || [];
    const s = -det2(prev, next) - centers.length;
    return { b: r[0], a: r[1], s, centers, isEmpty: centers.length === 0 };
  });
}

/**
 * Fast 2D unimodular visual reduction (Lagrange/Gauss reduction + angular-gap refinement).
 * Purely visual for Layer 2 so repeated mutations never visually collapse the fan or polygon.
 */
export function reduceBasisSL2(seed: Seed): Mat2 {
  const dirs = groupDirections(seed);
  if (dirs.length < 2) return ID_MAT;

  let G: Mat2 = [1, 0, 0, 1];
  const metric = (M: Mat2) => {
    let A = 0, B = 0, C = 0;
    for (const d of dirs) {
      const x = M[0] * d.b + M[1] * d.a;
      const y = M[2] * d.b + M[3] * d.a;
      A += x * x;
      B += x * y;
      C += y * y;
    }
    return { A, B, C };
  };

  for (let iter = 0; iter < 40; iter++) {
    const { A, B, C } = metric(G);
    if (C < A) {
      G = mulSL2([0, -1, 1, 0], G);
      continue;
    }
    const k = Math.round(B / Math.max(1e-9, A));
    if (k === 0) break;
    G = mulSL2([1, 0, -k, 1], G);
  }

  const scoreMat = (M: Mat2): [number, number, number] => {
    const pts = dirs.map((d) => [M[0] * d.b + M[1] * d.a, M[2] * d.b + M[3] * d.a] as Vec2);
    const angles = pts.map(([x, y]) => Math.atan2(y, x)).sort((u, v) => u - v);
    let minGap = Math.PI * 2;
    for (let i = 0; i < angles.length; i++) {
      const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2;
      const gap = next - angles[i];
      if (gap < minGap) minGap = gap;
    }
    const avgNorm = pts.reduce((s, [x, y]) => s + x * x + y * y, 0) / pts.length;
    const bonus = M[0] === 1 && M[1] === 0 && M[2] === 0 && M[3] === 1 ? 0.08 : 0;
    return [Math.min(minGap, 1.3) - 0.013 * avgNorm + bonus, minGap, -avgNorm];
  };

  let bestM = G;
  let bestScore = scoreMat(G);

  const cmpScore = (a: [number, number, number], b: [number, number, number]) =>
    a[0] !== b[0] ? a[0] - b[0] : a[1] !== b[1] ? a[1] - b[1] : a[2] - b[2];

  const R = 3;
  for (let a = -R; a <= R; a++) {
    for (let b = -R; b <= R; b++) {
      for (let c = -R; c <= R; c++) {
        for (let d = -R; d <= R; d++) {
          if (a * d - b * c !== 1) continue;
          const cand = mulSL2([a, b, c, d], G);
          const sc = scoreMat(cand);
          if (cmpScore(sc, bestScore) > 0) {
            bestScore = sc;
            bestM = cand;
          }
        }
      }
    }
  }

  const rots: Mat2[] = [
    bestM,
    mulSL2([0, -1, 1, 0], bestM),
    mulSL2([-1, 0, 0, -1], bestM),
    mulSL2([0, 1, -1, 0], bestM),
  ];
  rots.sort((u, v) => {
    const du = Math.abs(u[0] - 1) + Math.abs(u[1]) + Math.abs(u[2]) + Math.abs(u[3] - 1);
    const dv = Math.abs(v[0] - 1) + Math.abs(v[1]) + Math.abs(v[2]) + Math.abs(v[3] - 1);
    return du - dv;
  });
  return rots[0];
}

export interface NotableCharacter {
  key: string;
  labelJa: string;
  labelEn: string;
  x: Vec2; // primitive character in the SAME basis as `seed` passed to findNotableCharacters
  r: number;
  f: number;
  fZero: number;
  fPole: number;
  maxAbsB: number;
  minSpan: number;
  hasInvalidVertical: boolean;
}

function evalCharacterQuick(seed: Seed, x: Vec2) {
  const y0 = canonicalComplement(seed, x, 0);
  let r = 0;
  let f = 0;
  let fZero = 0;
  let fPole = 0;
  let maxAbsB = 0;
  let maxInfCeil = -Infinity;
  let maxZeroCeil = -Infinity;
  const verticalDs: number[] = [];

  for (const [v1, v2, d] of seed) {
    const { b, verticalA } = evalCharOnVec([v1, v2], x);
    const a = y0[0] * v1 + y0[1] * v2;
    if (Math.abs(b) > maxAbsB) maxAbsB = Math.abs(b);
    if (b > 0) {
      r += b * d;
      const cl = Math.ceil(a / b);
      if (cl > maxZeroCeil) maxZeroCeil = cl;
    } else if (b < 0) {
      const cl = Math.ceil(a / -b);
      if (cl > maxInfCeil) maxInfCeil = cl;
    } else {
      f++;
      verticalDs.push(d);
      if (verticalA === -1) fZero++;
      else fPole++;
    }
  }

  const hasInvalidVertical = verticalDs.some((d) => d > r);
  const minSpan =
    maxInfCeil === -Infinity || maxZeroCeil === -Infinity
      ? 0
      : Math.max(0, maxInfCeil + maxZeroCeil);
  return { r, f, fZero, fPole, maxAbsB, minSpan, hasInvalidVertical };
}

/**
 * Discover notable primitive characters x in M for the given seed (in `seed`'s coordinates).
 * Every quantity here (rank r, vertical count f, ramification max |b_i|, degree span)
 * depends ONLY on the primitive character x in M, independent of any complement y.
 */
export function findNotableCharacters(seed: Seed): NotableCharacter[] {
  const reduced = reduceBasisSL2(seed);
  const redSeed = applySL2(seed, reduced);
  const dirs = groupDirections(redSeed);

  const candSet = new Set<string>();
  const addRedChar = (p: number, q: number) => {
    const norm = normalizePrimitive(p, q);
    if (!norm) return;
    // Transform back from redSeed coordinates to seed coordinates: x_seed = x_red * reduced
    const xSeed = transformCharFromView(norm, reduced);
    const normSeed = normalizePrimitive(xSeed[0], xSeed[1]);
    if (normSeed) candSet.add(`${normSeed[0]},${normSeed[1]}`);
  };

  // All ray-annihilating primitive characters +-beta_rho (putting each ray on ker(x))
  for (const d of dirs) {
    addRedChar(-d.a, d.b);
    addRedChar(d.a, -d.b);
  }
  // Small primitive characters in reduced coordinates
  for (let p = -4; p <= 4; p++) {
    for (let q = -4; q <= 4; q++) {
      if (p !== 0 || q !== 0) addRedChar(p, q);
    }
  }
  // Also always include standard (1,0) and (0,1)
  candSet.add('1,0');
  candSet.add('0,1');

  const evaluated: Array<{
    x: Vec2;
    r: number;
    f: number;
    fZero: number;
    fPole: number;
    maxAbsB: number;
    minSpan: number;
    hasInvalidVertical: boolean;
  }> = [];

  for (const key of candSet) {
    const [p, q] = key.split(',').map(Number);
    const x: Vec2 = [p, q];
    const stats = evalCharacterQuick(seed, x);
    if (stats.r > 0) evaluated.push({ x, ...stats });
  }

  const result: NotableCharacter[] = [];
  const seen = new Set<string>();
  const pushUnique = (key: string, labelJa: string, labelEn: string, x: Vec2) => {
    const norm = normalizePrimitive(x[0], x[1]);
    if (!norm) return;
    const sig = `${norm[0]},${norm[1]}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    const stats = evalCharacterQuick(seed, norm);
    result.push({ key, labelJa, labelEn, x: norm, ...stats });
  };

  // 1. Standard x = (1, 0)
  pushUnique('std', '標準 $x = (1,0)$', 'Standard $x = (1,0)$', STD_CHAR);

  // 2. Min rank r (prefer valid vertical, no finite poles, small span, large f)
  const byMinR = [...evaluated].sort(
    (a, b) =>
      Number(a.hasInvalidVertical) - Number(b.hasInvalidVertical) ||
      a.r - b.r ||
      Number(a.fPole > 0) - Number(b.fPole > 0) ||
      a.minSpan - b.minSpan ||
      b.f - a.f
  );
  if (byMinR[0]) {
    pushUnique('minR', `最小階数 ($r = ${byMinR[0].r}$)`, `Min rank ($r = ${byMinR[0].r}$)`, byMinR[0].x);
  }

  // 3. Unramified (max |b_i| = 1) if available
  const unram = evaluated
    .filter((e) => e.maxAbsB === 1 && !e.hasInvalidVertical)
    .sort((a, b) => Number(a.fPole > 0) - Number(b.fPole > 0) || a.r - b.r || a.minSpan - b.minSpan || b.f - a.f);
  if (unram[0]) {
    pushUnique('unram', `不分岐 ($r = ${unram[0].r}$)`, `Unramified ($r = ${unram[0].r}$)`, unram[0].x);
  }

  // 4. Max vertical singularities f
  const byMaxF = [...evaluated].sort(
    (a, b) =>
      Number(a.hasInvalidVertical) - Number(b.hasInvalidVertical) ||
      b.f - a.f ||
      Number(a.fPole > 0) - Number(b.fPole > 0) ||
      a.r - b.r ||
      a.minSpan - b.minSpan
  );
  if (byMaxF[0] && byMaxF[0].f > 0) {
    pushUnique('maxF', `垂直最大 ($f = ${byMaxF[0].f}$)`, `Max vertical ($f = ${byMaxF[0].f}$)`, byMaxF[0].x);
  }

  // 5. Transverse / No vertical singularities (f = 0)
  const noVert = evaluated
    .filter((e) => e.f === 0)
    .sort((a, b) => a.r - b.r || a.minSpan - b.minSpan);
  if (noVert[0]) {
    pushUnique('noF', `垂直なし ($f = 0,\\; r = ${noVert[0].r}$)`, `No vertical ($f = 0,\\; r = ${noVert[0].r}$)`, noVert[0].x);
  }

  // 6. Every distinct ray direction of `seed` as a vertical (zero-preferring) projection
  const rayCands = groupDirections(seed)
    .map((d) => {
      const x = normalizePrimitive(-d.a, d.b)!;
      return { d, x, stats: evalCharacterQuick(seed, x) };
    })
    .filter((c) => c.stats.r > 0)
    .sort(
      (a, b) =>
        Number(a.stats.hasInvalidVertical) - Number(b.stats.hasInvalidVertical) ||
        a.stats.r - b.stats.r ||
        b.stats.f - a.stats.f
    );
  for (const rc of rayCands.slice(0, 8)) {
    pushUnique(
      `ray-${rc.d.b},${rc.d.a}`,
      `$\\ker x \\ni (${rc.d.b},${rc.d.a})$ ($r=${rc.stats.r},\\; f=${rc.stats.f}$)`,
      `$\\ker x \\ni (${rc.d.b},${rc.d.a})$ ($r=${rc.stats.r},\\; f=${rc.stats.f}$)`,
      rc.x
    );
  }

  return result;
}

export interface CharacterOrbitItem {
  x: Vec2;
  v: Vec2; // verticalVectorForChar(x) = [-x[1], x[0]]
  theta: number; // atan2(v[1], v[0]) in (-pi, pi]
  isWall: boolean;
  r: number;
  f: number;
  fZero: number;
  fPole: number;
  maxAbsB: number;
}

function angleDeltaCCW(from: number, to: number): number {
  let d = to - from;
  while (d <= 0) d += 2 * Math.PI;
  while (d > 2 * Math.PI) d -= 2 * Math.PI;
  return d;
}

export function shortestAngleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Build the canonical counterclockwise 360-degree wall-and-chamber orbit of primitive
 * characters x in M for `seed` (in `seed`'s coordinates).
 *
 * Alternates between:
 *  - walls (ker x passing through a ray of `seed`, giving vertical finite singularities f > 0), and
 *  - chambers (minimal-rank transverse primitive character strictly between adjacent walls, f = 0).
 */
export function buildCharacterOrbit(seed: Seed): CharacterOrbitItem[] {
  const dirs = groupDirections(seed);
  const reduced = reduceBasisSL2(seed);

  // Collect all distinct wall vectors +-v_ray in seed coordinates
  const wallMap = new Map<string, Vec2>();
  for (const d of dirs) {
    const pos = normalizePrimitive(d.b, d.a);
    const neg = normalizePrimitive(-d.b, -d.a);
    if (pos) wallMap.set(`${pos[0]},${pos[1]}`, pos);
    if (neg) wallMap.set(`${neg[0]},${neg[1]}`, neg);
  }
  const walls = Array.from(wallMap.values()).sort(
    (u, w) => Math.atan2(u[1], u[0]) - Math.atan2(w[1], w[0])
  );

  // Pool of candidate transverse vectors v in seed coordinates (from reduced small lattice + sums)
  const poolMap = new Map<string, Vec2>();
  const addPool = (v: Vec2 | null) => {
    if (!v) return;
    const k = `${v[0]},${v[1]}`;
    if (!wallMap.has(k)) poolMap.set(k, v);
  };
  const invReduced = invSL2(reduced);
  for (let vx = -4; vx <= 4; vx++) {
    for (let vy = -4; vy <= 4; vy++) {
      if (vx === 0 && vy === 0) continue;
      const p = normalizePrimitive(vx, vy);
      if (!p) continue;
      addPool(p);
      // Also pull back reduced-coordinate small vectors into seed coordinates
      addPool(
        normalizePrimitive(
          invReduced[0] * p[0] + invReduced[1] * p[1],
          invReduced[2] * p[0] + invReduced[3] * p[1]
        )
      );
    }
  }
  // Always include mid-sums of adjacent walls
  for (let i = 0; i < walls.length; i++) {
    const wA = walls[i];
    const wB = walls[(i + 1) % walls.length];
    addPool(normalizePrimitive(wA[0] + wB[0], wA[1] + wB[1]));
    addPool(normalizePrimitive(2 * wA[0] + wB[0], 2 * wA[1] + wB[1]));
    addPool(normalizePrimitive(wA[0] + 2 * wB[0], wA[1] + 2 * wB[1]));
  }
  const pool = Array.from(poolMap.values()).map((v) => ({
    v,
    theta: Math.atan2(v[1], v[0]),
  }));

  const selectedMap = new Map<string, { v: Vec2; isWall: boolean }>();
  for (const w of walls) {
    selectedMap.set(`${w[0]},${w[1]}`, { v: w, isWall: true });
  }

  // Pick the minimal-rank transverse representative inside each open chamber (wA, wB)
  for (let i = 0; i < walls.length; i++) {
    const wA = walls[i];
    const wB = walls[(i + 1) % walls.length];
    const thA = Math.atan2(wA[1], wA[0]);
    const span = angleDeltaCCW(thA, Math.atan2(wB[1], wB[0]));

    const inside = pool.filter((cand) => {
      const rel = angleDeltaCCW(thA, cand.theta);
      return rel > 1e-6 && rel < span - 1e-6;
    });

    let best: { v: Vec2; r: number; maxAbsB: number; norm1: number } | null = null;
    for (const cand of inside) {
      const x: Vec2 = [cand.v[1], -cand.v[0]];
      const st = evalCharacterQuick(seed, x);
      if (st.r <= 0) continue;
      const norm1 = Math.abs(cand.v[0]) + Math.abs(cand.v[1]);
      if (
        !best ||
        st.r < best.r ||
        (st.r === best.r && st.maxAbsB < best.maxAbsB) ||
        (st.r === best.r && st.maxAbsB === best.maxAbsB && norm1 < best.norm1)
      ) {
        best = { v: cand.v, r: st.r, maxAbsB: st.maxAbsB, norm1 };
      }
    }
    if (best) {
      selectedMap.set(`${best.v[0]},${best.v[1]}`, { v: best.v, isWall: false });
    }
  }

  const items: CharacterOrbitItem[] = [];
  for (const { v, isWall } of selectedMap.values()) {
    const x: Vec2 = [v[1], -v[0]];
    const st = evalCharacterQuick(seed, x);
    if (st.r <= 0) continue;
    items.push({
      x,
      v,
      theta: Math.atan2(v[1], v[0]),
      isWall,
      r: st.r,
      f: st.f,
      fZero: st.fZero,
      fPole: st.fPole,
      maxAbsB: st.maxAbsB,
    });
  }

  items.sort((a, b) => a.theta - b.theta);
  return items;
}

/**
 * Step counterclockwise (delta = +1) or clockwise (delta = -1) along the discrete character orbit.
 */
export function stepCharacterOrbit(
  orbit: CharacterOrbitItem[],
  curX: Vec2,
  delta: 1 | -1
): Vec2 {
  if (orbit.length === 0) return curX;
  const exactIdx = orbit.findIndex((it) => it.x[0] === curX[0] && it.x[1] === curX[1]);
  if (exactIdx >= 0) {
    return orbit[(exactIdx + delta + orbit.length) % orbit.length].x;
  }
  const curV = verticalVectorForChar(curX);
  const curTheta = Math.atan2(curV[1], curV[0]);
  let best = orbit[0];
  let bestDist = Infinity;
  for (const it of orbit) {
    const dist =
      delta === 1
        ? angleDeltaCCW(curTheta, it.theta)
        : angleDeltaCCW(it.theta, curTheta);
    if (dist > 1e-6 && dist < bestDist) {
      bestDist = dist;
      best = it;
    }
  }
  return best.x;
}

/**
 * Find the orbit item whose ker(x) ray angle is closest to `theta` (for interactive fan drag).
 */
export function snapCharacterByAngle(
  orbit: CharacterOrbitItem[],
  theta: number
): CharacterOrbitItem | null {
  if (orbit.length === 0) return null;
  let best = orbit[0];
  let bestAbs = Math.abs(shortestAngleDiff(best.theta, theta));
  for (let i = 1; i < orbit.length; i++) {
    const d = Math.abs(shortestAngleDiff(orbit[i].theta, theta));
    if (d < bestAbs) {
      bestAbs = d;
      best = orbit[i];
    }
  }
  return best;
}
