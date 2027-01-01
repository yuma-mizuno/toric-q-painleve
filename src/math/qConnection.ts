import type { Seed, Vec2 } from '../types';
import {
  applySL2,
  canonicalComplement,
  computePolygon,
  evalCharOnVec,
  formatFrac,
  formatFracPlain,
  gcdList,
  matFromCharAndComplement,
  verticalVectorForChar,
} from './seed';

export interface VertexRole {
  idx: number;
  j: number; // 1-indexed label t_j
  v: Vec2; // vector in current displayed basis
  beta: Vec2; // boundary character det(v_i, -) = (-v2, v1)
  b: number; // x(v_i) — depends ONLY on primitive character x
  a: number; // y(v_i) — shifts by +k*b_i under y -> y + k*x; invariant (+-1) when b_i = 0
  a0: number; // y0(v_i) for canonical base complement
  d: number;
  side: 'zero' | 'inf' | 'finite';
  l: number; // |b|
  slopeTex: string;
  slopePlain: string;
}

export interface QConnectionData {
  // Primitive-character projection (intrinsic to x in M alone)
  charX: Vec2;
  vertV: Vec2;
  compY0: Vec2;
  compY: Vec2;
  shiftK: number;

  // Intrinsic invariants of x (completely unchanged when shifting y -> y + k*x)
  r: number;
  degV: 1;
  dGcd: number;
  f: number;
  fZeroCount: number; // vertical a_i = -1 (zeros of A_y: V -> sigma*V)
  fPoleCount: number; // vertical a_i = +1 (poles of A_y: V -> sigma*V)
  maxAbsB: number;
  minSpan: number;
  invalidVertical: VertexRole[];
  uZeroPower: number; // X-exponent in det A_y^(0)(X)

  vertices: VertexRole[];
  I0: VertexRole[];
  Iinf: VertexRole[];
  If: VertexRole[];

  // LaTeX formulas (with \htmlData{j=...}{...} for 4-way hover highlighting)
  bundleTex: string;
  coordRepTex: string;
  detTex: string;
  detInfTex: string;
  periodTex: string;
  originIntrinsicTex: string;
  originFormalTex: string;
  infIntrinsicTex: string;
  infFormalTex: string;
  finiteSingTex: string;
  localTypeTex: string;
  hilbertTex: string;

  // Spectral curve support (oriented by (x, y))
  spectralMonomials: Vec2[];
  spectralCount: number;
  spectralInterior: number;
}

function mark(j: number, tex: string): string {
  return `\\htmlData{j=${j}}{${tex}}`;
}

function power(base: string, exp: number): string {
  if (exp === 0) return '';
  if (exp === 1) return base;
  return `${base}^{${exp}}`;
}

function tSym(j: number, exp = 1): string {
  const base = `t_{${j}}`;
  if (exp === 1) return mark(j, base);
  return mark(j, `${base}^{${exp}}`);
}

function cyclicFormalBlock(j: number, l: number, a: number, d: number, eps: 1 | -1): string {
  const gamma = tSym(j, -eps);
  if (l === 1) {
    const zPow = a === 0 ? '' : power('z', -a);
    const idMat = d > 1 ? `I_{${d}}` : '';
    return mark(j, `t_{${j}}${eps === 1 ? '^{-1}' : ''}${zPow}${idMat}`);
  }
  const core = `\\mathrm{Cyc}_{${l},${a}}(${gamma})`;
  return d > 1 ? `${core}^{\\oplus ${d}}` : core;
}

function intrinsicFormalBlock(v: VertexRole, isOrigin: boolean): string {
  const minB = isOrigin ? 0 : v.b;
  const base = `\\big(\\mathcal A / \\mathcal A(Z_{\\beta_{${v.j}}} - ${tSym(v.j)})\\big)^{\\wedge}_{\\ge ${minB}}`;
  return v.d > 1 ? `{${base}}^{\\oplus ${v.d}}` : base;
}

/**
 * Compute degree-1 toric q-connection data determined by a SINGLE primitive character x in M,
 * following AutoMath PR #1608 (principal-parts-and-toric-q-connections.md) &
 * ToricQConnectionsAndHilbertSchemes, using the V -> sigma^* V direction (A_y = F_y^{-1}).
 *
 * Choosing a complement y = y_0 + k*x with det(x, y) = 1 is strictly auxiliary for
 * writing explicit coordinate expressions A_y (A_{y+kx} = X^{-k} A_y, a'_i = a_i + k b_i);
 * V, rank r, deg V = 1, vertical singularities X = xi_i, Smith exponents, and
 * A-module formal blocks depend ONLY on the primitive character x.
 */
export function computeQConnection(
  seed: Seed,
  charX: Vec2,
  shiftK = 0,
  genus?: number
): QConnectionData {
  const vertV = verticalVectorForChar(charX);
  const compY0 = canonicalComplement(seed, charX, 0);
  const compY = canonicalComplement(seed, charX, shiftK);

  const vertices: VertexRole[] = seed.map(([v1, v2, d], idx) => {
    const j = idx + 1;
    const { b, side, verticalA } = evalCharOnVec([v1, v2], charX);
    const a0 = compY0[0] * v1 + compY0[1] * v2;
    const a = compY[0] * v1 + compY[1] * v2;
    const beta: Vec2 = [-v2, v1];

    if (side === 'zero') {
      return {
        idx,
        j,
        v: [v1, v2],
        beta,
        b,
        a,
        a0,
        d,
        side,
        l: b,
        slopeTex: formatFrac(a, b),
        slopePlain: formatFracPlain(a, b),
      };
    }
    if (side === 'inf') {
      return {
        idx,
        j,
        v: [v1, v2],
        beta,
        b,
        a,
        a0,
        d,
        side,
        l: -b,
        slopeTex: formatFrac(a, -b),
        slopePlain: formatFracPlain(a, -b),
      };
    }
    // Vertical: a_i = +-1 is canonical and independent of complement y
    const va = verticalA ?? (a >= 0 ? 1 : -1);
    return {
      idx,
      j,
      v: [v1, v2],
      beta,
      b: 0,
      a: va,
      a0: va,
      d,
      side: 'finite',
      l: 0,
      slopeTex: String(va),
      slopePlain: String(va),
    };
  });

  const I0 = vertices.filter((v) => v.side === 'zero');
  const Iinf = vertices.filter((v) => v.side === 'inf');
  const If = vertices.filter((v) => v.side === 'finite');

  const r = I0.reduce((acc, v) => acc + v.l * v.d, 0);
  const dGcd = gcdList(vertices.map((v) => v.d));
  const f = If.length;
  const fZeroCount = If.filter((v) => v.a === -1).length;
  const fPoleCount = If.filter((v) => v.a === 1).length;
  const maxAbsB = vertices.reduce((acc, v) => Math.max(acc, Math.abs(v.b)), 0);
  const invalidVertical = If.filter((v) => v.d > r);

  // Complement-invariant minimal span: max_{b<0} ceil(a/(-b)) + max_{b>0} ceil(a/b)
  const maxInfCeil = Iinf.length ? Math.max(...Iinf.map((v) => Math.ceil(v.a / v.l))) : 0;
  const maxZeroCeil = I0.length ? Math.max(...I0.map((v) => Math.ceil(v.a / v.l))) : 0;
  const minSpan = Math.max(0, maxInfCeil + maxZeroCeil);

  const uZeroPower = I0.reduce((acc, v) => acc + -v.a * v.d, 0);

  // 1. Entry-specific degree-1 bundle & slope stability
  const openSplitting =
    r === 1
      ? '\\mathcal O(1)'
      : r === 2
        ? '\\mathcal O(1) \\oplus \\mathcal O'
        : `\\mathcal O(1) \\oplus \\mathcal O^{\\oplus ${r - 1}}`;
  const bundleTex =
    `\\operatorname{rk} V = ${r},\\qquad \\deg V = 1,\\qquad V|_{\\mathcal M_{\\mathrm{dR}}^\\circ} \\cong ${openSplitting},\\qquad ` +
    `\\frac{\\deg V_E}{\\operatorname{rk} V_E} < \\frac{1}{${r}}`;

  // 2. Entry-specific coordinate representation via auxiliary oriented complement y = y_0 + k x
  const coordRepTex =
    `A_y\\colon V \\dashrightarrow \\sigma^* V\\quad \\bigl(y = (${compY[0]}, ${compY[1]}),\\; \\det(x,y) = 1\\bigr),\\qquad ` +
    `A_{y + k x} = X^{-k} A_y`;

  // 3. Period relation q = prod (-t_i)^{-d_i} (no primitivity assumption on d)
  const totalD = vertices.reduce((acc, v) => acc + v.d, 0);
  const signStr = totalD % 2 === 0 ? '' : '-';
  const periodFactors = vertices.map((v) => tSym(v.j, -v.d)).join('\\,\\allowbreak ');
  const periodTex = `q = ${signStr}${periodFactors}`;

  // 6. Determinant in origin & infinity charts of det V \cong O(1)
  // Matches PR #1608: det F_y^(inf) = q * det F_y^(0), so for A_y = F_y^{-1}:
  // det A_y^(0)(X) = q * C_inf * X^{u0} * prod_{a=-1}(X-t_j)^{d_j} / prod_{a=+1}(X-t_j^{-1})^{d_j}
  // det A_y^(inf)(X) = q^{-1} det A_y^(0)(X).
  const hSign = Iinf.reduce((acc, v) => acc + (v.l - 1) * v.d, 0);
  const leadCoeff = (hSign % 2 ? '-' : '') + 'q\\,' + Iinf.map((v) => tSym(v.j, v.d)).join('\\,');
  const xPow = uZeroPower === 0 ? '' : uZeroPower === 1 ? 'X' : `X^{${uZeroPower}}`;
  const zeroFactors = If.filter((v) => v.a === -1).map((v) => power(`(X-${tSym(v.j)})`, v.d));
  const poleFactors = If.filter((v) => v.a === 1).map((v) => power(`(X-${tSym(v.j, -1)})`, v.d));
  let finiteDetPart = '';
  if (poleFactors.length === 0) {
    finiteDetPart = zeroFactors.join('\\allowbreak ');
  } else if (zeroFactors.length === 0) {
    finiteDetPart = `\\frac{1}{${poleFactors.join('\\,')}}`;
  } else {
    finiteDetPart = `\\frac{${zeroFactors.join('\\,')}}{${poleFactors.join('\\,')}}`;
  }
  const detTex =
    `\\det A_y^{(0)}(X) = ${leadCoeff}${xPow ? `\\,${xPow}` : ''}${finiteDetPart ? `\\,${finiteDetPart}` : ''}`;
  const detInfTex = `\\det A_y^{(\\infty)}(X) = q^{-1}\\det A_y^{(0)}(X)`;

  // 7. Origin (X = 0, b_i > 0) & Infinity (X = inf, b_i < 0) formal data
  const originIntrinsicTex = I0.length
    ? I0.map((v) => intrinsicFormalBlock(v, true)).join(' \\oplus ')
    : '\\varnothing';
  const originFormalTex =
    'A_y \\sim_q ' +
    (I0.length ? I0.map((v) => cyclicFormalBlock(v.j, v.l, v.a, v.d, 1)).join(' \\oplus ') : '\\varnothing');

  const infIntrinsicTex = Iinf.length
    ? Iinf.map((v) => intrinsicFormalBlock(v, false)).join(' \\oplus ')
    : '\\varnothing';
  const infFormalTex =
    'A_y \\sim_q ' +
    (Iinf.length ? Iinf.map((v) => cyclicFormalBlock(v.j, v.l, v.a, v.d, -1)).join(' \\oplus ') : '\\varnothing');

  // 8. Vertical / finite nonzero singularities (X = t_i for zeros, X = t_i^{-1} for poles; independent of y)
  let finiteSingTex = '\\varnothing \\quad (f = 0)';
  if (If.length > 0) {
    const distinctKinds = new Map<string, { sign: number; d: number; js: number[] }>();
    for (const v of If) {
      // For A_y: V -> sigma^* V, Smith exponent is -a_i (multiplicity d_i)
      const key = `${-v.a}:${v.d}`;
      const cur = distinctKinds.get(key) || { sign: -v.a, d: v.d, js: [] };
      cur.js.push(v.j);
      distinctKinds.set(key, cur);
    }
    const sortedKinds = Array.from(distinctKinds.values()).sort(
      (u, w) => w.sign - u.sign || u.d - w.d
    );
    const rows = sortedKinds.map(({ sign, d, js }) => {
      const isZero = sign === 1;
      const single = js.length === 1;
      const pt = single
        ? isZero
          ? tSym(js[0])
          : tSym(js[0], -1)
        : isZero
          ? 't_i'
          : 't_i^{-1}';
      const factor = isZero ? `(X - ${pt})` : `(X - ${pt})^{-1}`;
      const cond = single
        ? `X = ${pt}`
        : `X = ${pt},\\; i \\in \\{${js.map((j) => mark(j, String(j))).join(',')}\\}`;

      if (d > r) {
        return { lhs: '', rhs: `\\varnothing`, cond: `${cond},\\; d_i = ${d} > r = ${r}` };
      }
      if (d === r) {
        const rhs = r === 1 ? (isZero ? `X - ${pt}` : factor) : `${factor}\\,I_{${r}}`;
        return { lhs: 'A_y(X)', rhs, cond };
      }
      const firstEntry = d === 1 ? (isZero ? `X - ${pt}` : factor) : `${factor}\\,I_{${d}}`;
      const restEntry = r - d === 1 ? '1' : `I_{${r - d}}`;
      return {
        lhs: 'A_y(X)',
        rhs: `\\operatorname{diag}\\bigl(${firstEntry},\\, ${restEntry}\\bigr)`,
        cond,
      };
    });

    if (rows.length === 1) {
      const row = rows[0];
      finiteSingTex = row.lhs
        ? `${row.lhs} \\sim_{\\mathrm{Smith}} ${row.rhs} \\qquad (${row.cond})`
        : `${row.rhs} \\qquad (${row.cond})`;
    } else {
      const alignedRows = rows.map((row, idx) => {
        const comma = idx < rows.length - 1 ? ',' : '';
        return row.lhs
          ? `${row.lhs} &\\sim_{\\mathrm{Smith}} ${row.rhs} && (${row.cond})${comma}`
          : `&${row.rhs} && (${row.cond})${comma}`;
      });
      finiteSingTex = `\\begin{aligned} ${alignedRows.join(' \\\\ ')} \\end{aligned}`;
    }
  }

  // 9. Local slope type S_y (with explicit complement y)
  const groupSide = (list: VertexRole[]) => {
    const map = new Map<string, { slopeTex: string; items: VertexRole[] }>();
    for (const v of list) {
      const key = `${v.b},${v.a}`;
      const g = map.get(key) || { slopeTex: v.slopeTex, items: [] };
      g.items.push(v);
      map.set(key, g);
    }
    return Array.from(map.values())
      .map((g) => `\\big[${g.slopeTex}\\,;\\,${g.items.map((it) => mark(it.j, String(it.d))).join(',')}\\big]`)
      .join('\\,');
  };

  const zeroSlopeTex = groupSide(I0) || '\\varnothing';
  const infSlopeTex = groupSide(Iinf) || '\\varnothing';
  const finTypeTex =
    If.length === 0
      ? '\\varnothing'
      : If.map((v) => mark(v.j, v.a === -1 ? String(v.d) : `-${v.d}`)).join(',');
  const localTypeTex = `\\mathcal S_y = \\big(\\, ${zeroSlopeTex} \\;\\big|\\; ${infSlopeTex} \\;\\big|\\; ${finTypeTex} \\,\\big)`;

  // 10. Spectral polygon in oriented (x, y) coordinates & Hilbert scheme birationality
  const orientedSeed = applySL2(seed, matFromCharAndComplement(charX, compY));
  const poly = computePolygon(orientedSeed);
  const gVal = genus ?? poly.genus;

  const hilbertTex =
    gVal === 1
      ? `\\mathcal M_{\\mathrm{dR}} \\simeq \\operatorname{Hilb}^{1}(U) \\simeq U,\\qquad \\dim \\mathcal M_{\\mathrm{dR}} = 2`
      : `\\mathcal M_{\\mathrm{dR}} \\supset \\mathcal M_{\\mathrm{dR}}^\\circ \\simeq \\mathcal H^\\circ = \\{Z \\in \\operatorname{Hilb}^{${gVal}}(U) : R\\Gamma(Y, I_Z(L - D)) = 0\\},\\qquad \\dim \\mathcal M_{\\mathrm{dR}} = ${2 * gVal}`;

  const rotated = poly.corners.map(([px, py]) => [py, -px] as Vec2);
  const minRX = Math.min(...rotated.map((p) => p[0]));
  const minRY = Math.min(...rotated.map((p) => p[1]));
  const maxRX = Math.max(...rotated.map((p) => p[0]));
  const maxRY = Math.max(...rotated.map((p) => p[1]));
  const shiftedCorners = rotated.map(([px, py]) => [px - minRX, py - minRY] as Vec2);

  const spectralMonomials: Vec2[] = [];
  const boxW = maxRX - minRX;
  const boxH = maxRY - minRY;
  if (boxW * boxH <= 1800) {
    for (let ix = 0; ix <= boxW; ix++) {
      for (let iy = 0; iy <= boxH; iy++) {
        let inside = true;
        for (let k = 0; k < shiftedCorners.length; k++) {
          const [x1, y1] = shiftedCorners[k];
          const [x2, y2] = shiftedCorners[(k + 1) % shiftedCorners.length];
          const cross = (x2 - x1) * (iy - y1) - (y2 - y1) * (ix - x1);
          if (cross < 0) {
            inside = false;
            break;
          }
        }
        if (inside) spectralMonomials.push([ix, iy]);
      }
    }
  }
  const spectralCount = poly.interiorLatticePoints + poly.boundaryLatticePoints;

  return {
    charX,
    vertV,
    compY0,
    compY,
    shiftK,
    r,
    degV: 1,
    dGcd,
    f,
    fZeroCount,
    fPoleCount,
    maxAbsB,
    minSpan,
    invalidVertical,
    uZeroPower,
    vertices,
    I0,
    Iinf,
    If,
    bundleTex,
    coordRepTex,
    detTex,
    detInfTex,
    periodTex,
    originIntrinsicTex,
    originFormalTex,
    infIntrinsicTex,
    infFormalTex,
    finiteSingTex,
    localTypeTex,
    hilbertTex,
    spectralMonomials,
    spectralCount,
    spectralInterior: poly.interiorLatticePoints,
  };
}
