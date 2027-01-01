import { useEffect, useMemo, useRef, useState } from 'react';
import type { FanMode, Seed, Vec2 } from '../types';
import {
  buildCharacterOrbit,
  canonicalComplement,
  computeSmoothFan,
  det2,
  evalCharOnVec,
  groupDirections,
  normalizePrimitive,
  snapCharacterByAngle,
  STD_CHAR,
  verticalVectorForChar,
  type CharacterOrbitItem,
} from '../math/seed';

export interface MutationAnimInfo {
  seq: number;
  vertexIdx: number;
  prevSeed: Seed;
  nextSeed: Seed;
  prevCharX: Vec2;
  nextCharX: Vec2;
}

interface FanDiagramProps {
  seed: Seed;
  mode: FanMode;
  charX?: Vec2;
  activeJ?: number | null;
  onHoverJ?: (j: number | null) => void;
  onClickJ?: (j: number, target?: EventTarget | null) => void;
  onClearPin?: () => void;
  mutationMode?: boolean;
  onSetCharX?: (x: Vec2) => void;
  characterOrbit?: CharacterOrbitItem[];
  lang?: 'ja' | 'en';
  showLabels?: boolean;
  showSmoothFan?: boolean;
  compact?: boolean;
  width?: number;
  height?: number;
  mutationAnim?: MutationAnimInfo | null;
}

const ANIM_DURATION_MS = 320;

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function shortestAngleDelta(from: number, to: number): number {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function roleColorForVec(v: Vec2, charX: Vec2): string {
  const { side } = evalCharOnVec(v, charX);
  if (side === 'zero') return 'var(--y-origin)';
  if (side === 'inf') return 'var(--y-inf)';
  return 'var(--y-finite)';
}

/**
 * Compute uniform-sector angles preserving exact cyclic order within the 4 q-connection sectors
 * determined by the primitive character x in M:
 * - x(v) > 0 (origin): (-pi/2, +pi/2)
 * - x(v) < 0 (infinity): (+pi/2, +3pi/2)
 * - x(v) = 0, v = -v_vert (a = -1): -pi/2
 * - x(v) = 0, v = +v_vert (a = +1): +pi/2
 */
function computeUniformAngles(
  rays: Array<{ b: number; a: number; angle: number }>,
  charX: Vec2,
  compY0: Vec2
): Map<string, number> {
  const map = new Map<string, number>();
  const project = (r: { b: number; a: number }) => {
    const xb = charX[0] * r.b + charX[1] * r.a;
    const ya = compY0[0] * r.b + compY0[1] * r.a;
    return { xb, ya, theta: Math.atan2(ya, xb) };
  };

  const right = rays
    .filter((r) => charX[0] * r.b + charX[1] * r.a > 0)
    .sort((u, v) => project(u).theta - project(v).theta);

  const left = rays
    .filter((r) => charX[0] * r.b + charX[1] * r.a < 0)
    .sort((u, v) => {
      const au = project(u).theta;
      const av = project(v).theta;
      const nu = au < 0 ? au + Math.PI * 2 : au;
      const nv = av < 0 ? av + Math.PI * 2 : av;
      return nu - nv;
    });

  right.forEach((r, i) => {
    const frac = (i + 1) / (right.length + 1);
    map.set(`${r.b},${r.a}`, -Math.PI / 2 + frac * Math.PI);
  });
  left.forEach((r, i) => {
    const frac = (i + 1) / (left.length + 1);
    map.set(`${r.b},${r.a}`, Math.PI / 2 + frac * Math.PI);
  });
  for (const r of rays) {
    const ev = evalCharOnVec([r.b, r.a], charX);
    if (ev.side === 'finite') {
      map.set(`${r.b},${r.a}`, ev.verticalA === -1 ? -Math.PI / 2 : Math.PI / 2);
    }
  }
  return map;
}

interface CircleVertexPose {
  idx: number;
  j: number;
  d: number;
  theta: number;
  frac: number;
  dotR: number;
  color: string;
}

function computeCirclePoses(
  seed: Seed,
  mode: 'circle' | 'uniform',
  charX: Vec2,
  compact: boolean
): Map<number, CircleVertexPose> {
  const dirs = groupDirections(seed);
  const compY0 = canonicalComplement(seed, charX, 0);
  const uniformAngles =
    mode === 'uniform'
      ? computeUniformAngles(
          dirs.map((d) => ({ b: d.b, a: d.a, angle: d.angle })),
          charX,
          compY0
        )
      : null;

  const map = new Map<number, CircleVertexPose>();
  for (const dir of dirs) {
    const theta =
      mode === 'uniform' && uniformAngles
        ? uniformAngles.get(`${dir.b},${dir.a}`) ?? dir.angle
        : dir.angle;
    const color = roleColorForVec([dir.b, dir.a], charX);
    const count = dir.items.length;
    const minFrac = count >= 8 ? 0.2 : 0.34;
    const maxFrac = count >= 8 ? 0.88 : 0.82;
    const dotR = compact ? 3.5 : count >= 9 ? 6.6 : 8.1;

    dir.items.forEach((it, idxInDir) => {
      const frac = count === 1 ? 0.62 : minFrac + ((maxFrac - minFrac) * idxInDir) / (count - 1);
      map.set(it.idx, { idx: it.idx, j: it.j, d: it.d, theta, frac, dotR, color });
    });
  }
  return map;
}

interface LatticeViewport {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  ox: number;
  oy: number;
  scale: number;
}

function computeLatticeViewport(
  pts: Array<{ b: number; a: number }>,
  width: number,
  height: number,
  compact: boolean
): LatticeViewport {
  const xs = pts.map((d) => d.b).concat([0]);
  const ys = pts.map((d) => d.a).concat([0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const pad = compact ? 18 : 68;
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY, compact ? 44 : 62);
  const ox = width / 2 - (scale * (minX + maxX)) / 2;
  const oy = height / 2 + (scale * (minY + maxY)) / 2;
  return { minX, maxX, minY, maxY, ox, oy, scale };
}

function computeLatticeDotPositions(
  seed: Seed,
  vp: LatticeViewport,
  charX: Vec2,
  compact: boolean
): Map<number, { bx: number; by: number; x2: number; y2: number; d: number; color: string; r: number }> {
  const dirs = groupDirections(seed);
  const px = (x: number) => vp.ox + x * vp.scale;
  const py = (y: number) => vp.oy - y * vp.scale;
  const map = new Map<number, { bx: number; by: number; x2: number; y2: number; d: number; color: string; r: number }>();

  for (const dir of dirs) {
    const x2 = px(dir.b);
    const y2 = py(dir.a);
    const len = Math.hypot(x2 - vp.ox, y2 - vp.oy) || 1;
    const ux = (x2 - vp.ox) / len;
    const uy = (y2 - vp.oy) / len;
    const perpX = -uy;
    const perpY = ux;
    const count = dir.items.length;
    const color = roleColorForVec([dir.b, dir.a], charX);

    dir.items.forEach((it, idxInDir) => {
      const perRow = compact ? 6 : 5;
      const row = Math.floor(idxInDir / perRow);
      const colIdx = idxInDir % perRow;
      const inThisRow = Math.min(perRow, count - row * perRow);
      const step = compact ? 8.5 : 17.5;
      const along = (compact ? 9 : 16) + row * (compact ? 9 : 17);
      const across = (colIdx - (inThisRow - 1) / 2) * step;
      const bx = x2 + ux * along + perpX * across;
      const by = y2 + uy * along + perpY * across;
      const r = compact ? 3.8 : 8.2;
      map.set(it.idx, { bx, by, x2, y2, d: it.d, color, r });
    });
  }
  return map;
}

export function FanDiagram({
  seed,
  mode,
  charX = STD_CHAR,
  activeJ = null,
  onHoverJ,
  onClickJ,
  onClearPin,
  mutationMode = false,
  onSetCharX,
  characterOrbit,
  lang = 'ja',
  showLabels = false,
  showSmoothFan = false,
  compact = false,
  width = 410,
  height = 330,
  mutationAnim = null,
}: FanDiagramProps) {
  // Minimal 320ms preemptible mutation animation progress (null when settled)
  const [animProgress, setAnimProgress] = useState<number | null>(null);
  const [animSeq, setAnimSeq] = useState<number>(0);

  // Interactive ker(x) drag state
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDraggingKer, setIsDraggingKer] = useState(false);
  const dragRef = useRef<{
    ox: number;
    oy: number;
    isTail: boolean;
    startPtrTheta: number;
    startBaseTheta: number;
    moved: boolean;
  } | null>(null);

  const orbit = useMemo(
    () => (compact || !onSetCharX ? [] : characterOrbit ?? buildCharacterOrbit(seed)),
    [compact, onSetCharX, characterOrbit, seed]
  );

  // Suppress accidental hover on a vertex that slides under a stationary cursor after mutation
  const clickPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressHoverRef = useRef<boolean>(false);

  const safeHoverJ = (j: number | null) => {
    if (isDraggingKer) return;
    if (j !== null && suppressHoverRef.current) return;
    onHoverJ?.(j);
  };

  const clientToSvg = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const loc = pt.matrixTransform(ctm.inverse());
      return { x: loc.x, y: loc.y };
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height,
    };
  };

  const startKerDrag = (
    e: React.PointerEvent<SVGGElement>,
    ox: number,
    oy: number,
    isTail: boolean
  ) => {
    if (!onSetCharX || orbit.length === 0) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const loc = clientToSvg(e.clientX, e.clientY);
    if (!loc) return;
    const vCur = verticalVectorForChar(charX);
    dragRef.current = {
      ox,
      oy,
      isTail,
      startPtrTheta: Math.atan2(-(loc.y - oy), loc.x - ox),
      startBaseTheta: Math.atan2(vCur[1], vCur[0]),
      moved: false,
    };
    setIsDraggingKer(true);
    onHoverJ?.(null);
  };

  const moveKerDrag = (e: React.PointerEvent<SVGGElement>) => {
    const dr = dragRef.current;
    if (!dr || !onSetCharX || orbit.length === 0) return;
    e.stopPropagation();
    const loc = clientToSvg(e.clientX, e.clientY);
    if (!loc) return;
    const ptrTheta = Math.atan2(-(loc.y - dr.oy), loc.x - dr.ox);
    if (Math.abs(shortestAngleDelta(dr.startPtrTheta, ptrTheta)) > 0.04) {
      dr.moved = true;
    }
    const targetTheta =
      mode === 'uniform'
        ? dr.startBaseTheta + shortestAngleDelta(dr.startPtrTheta, ptrTheta)
        : dr.isTail
          ? ptrTheta
          : ptrTheta + Math.PI;
    const snapped = snapCharacterByAngle(orbit, targetTheta);
    if (snapped && (snapped.x[0] !== charX[0] || snapped.x[1] !== charX[1])) {
      onSetCharX(snapped.x);
    }
  };

  const endKerDrag = (e: React.PointerEvent<SVGGElement>) => {
    const dr = dragRef.current;
    if (!dr) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    if (!dr.moved && dr.isTail && onSetCharX) {
      onSetCharX([-charX[0], -charX[1]]);
    }
    dragRef.current = null;
    setIsDraggingKer(false);
  };

  const handleRayLabelClick = (e: React.MouseEvent, b: number, a: number) => {
    if (!onSetCharX) return;
    e.stopPropagation();
    const pref = normalizePrimitive(-a, b);
    if (!pref) return;
    if (charX[0] === pref[0] && charX[1] === pref[1]) {
      onSetCharX([-pref[0], -pref[1]]);
    } else {
      onSetCharX(pref);
    }
  };

  const handleTooltip =
    lang === 'ja'
      ? 'ドラッグして ker x を回転（垂直零点側 β = +x）'
      : 'Drag to rotate ker x (vertical zero side β = +x)';
  const tailTooltip =
    lang === 'ja'
      ? 'ドラッグで回転 · クリックで −x に反転（垂直極側 β = −x）'
      : 'Drag to rotate · Click to flip −x (vertical pole side β = −x)';
  const rayLabelTooltip =
    lang === 'ja'
      ? 'クリックでこの射線を ker x に設定（再クリックで −x 反転）'
      : 'Click to align ker x to this ray (click again to flip −x)';

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!suppressHoverRef.current) return;
    const prev = clickPosRef.current;
    if (!prev || Math.hypot(e.clientX - prev.x, e.clientY - prev.y) >= 4) {
      suppressHoverRef.current = false;
      clickPosRef.current = null;
    }
  };

  const handleDotClick = (e: React.MouseEvent, j: number) => {
    e.stopPropagation();
    if (mutationMode) {
      clickPosRef.current = { x: e.clientX, y: e.clientY };
      suppressHoverRef.current = true;
      onHoverJ?.(null);
    }
    onClickJ?.(j, e.currentTarget);
  };

  useEffect(() => {
    if (compact || !mutationAnim || mutationAnim.seq === 0) {
      setAnimProgress(null);
      return;
    }
    suppressHoverRef.current = true;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAnimProgress(null);
      return;
    }

    setAnimSeq(mutationAnim.seq);
    setAnimProgress(0);

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / ANIM_DURATION_MS);
      if (raw >= 1) {
        setAnimProgress(null);
        return;
      }
      setAnimProgress(easeOutCubic(raw));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mutationAnim, compact]);

  const isAnimating = animProgress !== null && mutationAnim !== null && mutationAnim.seq === animSeq;

  const dirs = useMemo(() => groupDirections(seed), [seed]);
  const compY0 = useMemo(() => canonicalComplement(seed, charX, 0), [seed, charX]);
  const vertV = useMemo(() => verticalVectorForChar(charX), [charX]);

  const smoothRays = useMemo(
    () => (showSmoothFan && !compact ? computeSmoothFan(seed, 48) : null),
    [seed, showSmoothFan, compact]
  );

  const emptyRays = useMemo(
    () =>
      smoothRays
        ? smoothRays
            .filter((r) => r.isEmpty)
            .map((r) => ({ b: r.b, a: r.a, angle: Math.atan2(r.a, r.b) }))
        : [],
    [smoothRays]
  );

  const uniformAngles = useMemo(() => {
    if (mode !== 'uniform') return null;
    const all = [...dirs.map((d) => ({ b: d.b, a: d.a, angle: d.angle })), ...emptyRays];
    return computeUniformAngles(all, charX, compY0);
  }, [mode, dirs, emptyRays, charX, compY0]);

  // =========================================================================
  // ANIMATION FRAME (320ms): Clicked vertex flips across origin, half-plane shears
  // =========================================================================
  if (isAnimating && mutationAnim) {
    const p = animProgress!;
    const { vertexIdx, prevSeed, nextSeed, prevCharX, nextCharX } = mutationAnim;
    const vkOld = prevSeed[vertexIdx];
    const fadeOut = 1 - p;

    if (mode === 'lattice') {
      const prevPts = prevSeed.map(([b, a]) => ({ b, a }));
      const nextPts = nextSeed.map(([b, a]) => ({ b, a }));
      const vpPrev = computeLatticeViewport(prevPts, width, height, false);
      const vpNext = computeLatticeViewport(nextPts, width, height, false);
      const vp: LatticeViewport = {
        minX: Math.min(vpPrev.minX, vpNext.minX),
        maxX: Math.max(vpPrev.maxX, vpNext.maxX),
        minY: Math.min(vpPrev.minY, vpNext.minY),
        maxY: Math.max(vpPrev.maxY, vpNext.maxY),
        ox: vpPrev.ox + (vpNext.ox - vpPrev.ox) * p,
        oy: vpPrev.oy + (vpNext.oy - vpPrev.oy) * p,
        scale: vpPrev.scale + (vpNext.scale - vpPrev.scale) * p,
      };

      const prevPos = computeLatticeDotPositions(prevSeed, vp, prevCharX, false);
      const nextPos = computeLatticeDotPositions(nextSeed, vp, nextCharX, false);

      // Subtle mutation wall along +-vkOld
      const wallAngle = Math.atan2(vkOld[1], vkOld[0]);
      const wx = Math.cos(wallAngle);
      const wy = -Math.sin(wallAngle);
      const wallLen = Math.hypot(width, height) * 0.45;

      // Unique interpolated rays (one per vertex group or shifted vertex)
      const rayLines = nextSeed.map((_, idx) => {
        const a = prevPos.get(idx)!;
        const b = nextPos.get(idx)!;
        const isClicked = idx === vertexIdx;
        const x2 = a.x2 + (b.x2 - a.x2) * p;
        const y2 = a.y2 + (b.y2 - a.y2) * p;
        const bx = a.bx + (b.bx - a.bx) * p;
        const by = a.by + (b.by - a.by) * p;
        const shifted = !isClicked && det2([prevSeed[idx][0], prevSeed[idx][1]], [vkOld[0], vkOld[1]]) > 0;
        const color = p < 0.5 ? a.color : b.color;
        const dLabel = p < 0.5 ? a.d : b.d;
        return { idx, x2, y2, bx, by, r: b.r, color, dLabel, isClicked, shifted };
      });

      return (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block', maxHeight: 355 }}
          role="img"
          aria-label="Toric fan mutating"
        >
          {/* Fading mutation wall along v_k */}
          <line
            x1={vp.ox - wx * wallLen}
            y1={vp.oy - wy * wallLen}
            x2={vp.ox + wx * wallLen}
            y2={vp.oy + wy * wallLen}
            stroke="var(--y-accent)"
            strokeWidth="1.2"
            strokeDasharray="4,4"
            opacity={0.45 * fadeOut}
          />

          {/* Rays */}
          {rayLines.map((rl) => {
            const len = Math.hypot(rl.x2 - vp.ox, rl.y2 - vp.oy);
            if (len < 4) return null;
            const ux = (rl.x2 - vp.ox) / len;
            const uy = (rl.y2 - vp.oy) / len;
            const ax = rl.x2 - ux * 7;
            const ay = rl.y2 - uy * 7;
            return (
              <g key={`ray-${rl.idx}`}>
                <line
                  x1={vp.ox}
                  y1={vp.oy}
                  x2={ax}
                  y2={ay}
                  stroke={rl.color}
                  strokeWidth={rl.isClicked || rl.shifted ? 2.4 : 1.9}
                  opacity={rl.isClicked || rl.shifted ? 1 : 0.72}
                />
                <polygon
                  points={`${rl.x2},${rl.y2} ${ax - uy * 3.6},${ay + ux * 3.6} ${ax + uy * 3.6},${ay - ux * 3.6}`}
                  fill={rl.color}
                  opacity={rl.isClicked || rl.shifted ? 1 : 0.72}
                />
              </g>
            );
          })}

          {/* Dots */}
          {rayLines.map((rl) => (
            <g key={`dot-${rl.idx}`}>
              {rl.isClicked && (
                <circle
                  cx={rl.bx}
                  cy={rl.by}
                  r={rl.r + 4 + 4 * p}
                  fill="none"
                  stroke="var(--y-text-strong)"
                  strokeWidth="1.8"
                  opacity={0.75 * fadeOut}
                />
              )}
              <circle cx={rl.bx} cy={rl.by} r={rl.r} fill={rl.color} />
              <text
                x={rl.bx}
                y={rl.by + 3.6}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--y-dot-fg)"
              >
                {rl.dLabel}
              </text>
            </g>
          ))}

          <circle cx={vp.ox} cy={vp.oy} r={4} fill="var(--y-text-strong)" />
        </svg>
      );
    }

    // Circle / Uniform mode mutation animation
    const cx = width / 2;
    const cy = height / 2;
    const R = Math.min(width, height) * 0.37;
    const prevPoses = computeCirclePoses(prevSeed, mode, prevCharX, false);
    const nextPoses = computeCirclePoses(nextSeed, mode, nextCharX, false);

    // Subtle fading half-plane wedge for the shifted side (det(v_i, v_k) > 0 => clockwise of v_k)
    const clickedPrev = prevPoses.get(vertexIdx)!;
    const wallTheta = clickedPrev.theta;
    // In standard math coords (y up), det(v_i, v_k) > 0 means angle(v_i) in (wallTheta - pi, wallTheta)
    // In SVG coords (y down), angle theta -> (cx + R cos theta, cy - R sin theta)
    const pStartX = cx + Math.cos(wallTheta) * R;
    const pStartY = cy - Math.sin(wallTheta) * R;
    const pEndX = cx - Math.cos(wallTheta) * R;
    const pEndY = cy + Math.sin(wallTheta) * R;
    // Sweep flag 1 in SVG (clockwise on screen = decreasing math theta from wallTheta to wallTheta - pi)
    const halfPlanePath = `M ${cx} ${cy} L ${pStartX} ${pStartY} A ${R} ${R} 0 0 1 ${pEndX} ${pEndY} Z`;

    const kerTheta = mode === 'uniform' ? Math.PI / 2 : Math.atan2(vertV[1], vertV[0]);
    const kerUx = Math.cos(kerTheta);
    const kerUy = -Math.sin(kerTheta);

    const items = nextSeed.map((_, idx) => {
      const a = prevPoses.get(idx)!;
      const b = nextPoses.get(idx)!;
      const isClicked = idx === vertexIdx;
      const shifted = !isClicked && det2([prevSeed[idx][0], prevSeed[idx][1]], [vkOld[0], vkOld[1]]) > 0;
      const color = p < 0.5 ? a.color : b.color;
      const dLabel = p < 0.5 ? a.d : b.d;

      if (isClicked) {
        // Flip straight across the origin from old ray to opposite ray
        const x1 = cx + Math.cos(a.theta) * (R * a.frac);
        const y1 = cy - Math.sin(a.theta) * (R * a.frac);
        const x2 = cx + Math.cos(b.theta) * (R * b.frac);
        const y2 = cy - Math.sin(b.theta) * (R * b.frac);
        const bx = x1 + (x2 - x1) * p;
        const by = y1 + (y2 - y1) * p;

        // Ray tip shrinks to origin at p=0.5, then grows to opposite side
        const rayScale = Math.abs(1 - 2 * p);
        const activeTheta = p < 0.5 ? a.theta : b.theta;
        const rx = cx + Math.cos(activeTheta) * (R * rayScale);
        const ry = cy - Math.sin(activeTheta) * (R * rayScale);
        return { idx, bx, by, rx, ry, dotR: b.dotR, color, dLabel, isClicked, shifted, rayScale };
      }

      // Smooth angular sweep along the circle for shifted half-plane rays
      const dTheta = shortestAngleDelta(a.theta, b.theta);
      const theta = a.theta + dTheta * p;
      const frac = a.frac + (b.frac - a.frac) * p;
      const ux = Math.cos(theta);
      const uy = -Math.sin(theta);
      const bx = cx + ux * (R * frac);
      const by = cy + uy * (R * frac);
      const rx = cx + ux * R;
      const ry = cy + uy * R;
      return { idx, bx, by, rx, ry, dotR: b.dotR, color, dLabel, isClicked, shifted, rayScale: 1 };
    });

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', maxHeight: 355 }}
        role="img"
        aria-label="Toric fan mutating"
      >
        {/* Subtle fading wedge highlighting the shearing half-plane */}
        <path d={halfPlanePath} fill="var(--y-accent)" opacity={0.075 * fadeOut} />
        <line
          x1={pEndX}
          y1={pEndY}
          x2={pStartX}
          y2={pStartY}
          stroke="var(--y-accent)"
          strokeWidth="1.2"
          strokeDasharray="4,4"
          opacity={0.4 * fadeOut}
        />

        {/* Standard guides */}
        <line x1={cx - R - 18} y1={cy} x2={cx + R + 18} y2={cy} stroke="var(--y-line)" strokeWidth="0.85" strokeDasharray="3,3" />
        <line x1={cx} y1={cy - R - 18} x2={cx} y2={cy + R + 18} stroke="var(--y-line)" strokeWidth="0.85" strokeDasharray="3,3" />
        <line
          x1={cx - kerUx * (R + 18)}
          y1={cy - kerUy * (R + 18)}
          x2={cx + kerUx * (R + 18)}
          y2={cy + kerUy * (R + 18)}
          stroke="var(--y-finite)"
          strokeWidth="1.25"
          strokeDasharray="5,4"
          opacity="0.55"
        />
        <circle
          cx={cx}
          cy={cy}
          r={R}
          fill="none"
          stroke="var(--y-line-strong)"
          strokeWidth={mode === 'circle' ? 1.2 : 0.9}
          strokeDasharray={mode === 'uniform' ? '4,4' : undefined}
        />

        {/* Sweeping rays */}
        {items.map((it) => {
          const len = Math.hypot(it.rx - cx, it.ry - cy);
          if (len < 6) return null;
          const ux = (it.rx - cx) / len;
          const uy = (it.ry - cy) / len;
          const ax = it.rx - ux * 7;
          const ay = it.ry - uy * 7;
          return (
            <g key={`ray-${it.idx}`}>
              <line
                x1={cx}
                y1={cy}
                x2={ax}
                y2={ay}
                stroke={it.color}
                strokeWidth={it.isClicked || it.shifted ? 2.3 : 1.9}
                opacity={it.isClicked || it.shifted ? 1 : 0.72}
              />
              <polygon
                points={`${it.rx},${it.ry} ${ax - uy * 3.5},${ay + ux * 3.5} ${ax + uy * 3.5},${ay - ux * 3.5}`}
                fill={it.color}
                opacity={it.isClicked || it.shifted ? 1 : 0.72}
              />
            </g>
          );
        })}

        {/* Moving dots */}
        {items.map((it) => (
          <g key={`dot-${it.idx}`}>
            {it.isClicked && (
              <circle
                cx={it.bx}
                cy={it.by}
                r={it.dotR + 4 + 4 * p}
                fill="none"
                stroke="var(--y-text-strong)"
                strokeWidth="1.8"
                opacity={0.75 * fadeOut}
              />
            )}
            <circle cx={it.bx} cy={it.by} r={it.dotR} fill={it.color} />
            <text
              x={it.bx}
              y={it.by + (it.dotR < 7 ? 3.1 : 3.6)}
              textAnchor="middle"
              fontSize={it.dotR < 7 ? '9.2' : '10.5'}
              fontWeight="700"
              fill="var(--y-dot-fg)"
            >
              {it.dLabel}
            </text>
          </g>
        ))}

        <circle cx={cx} cy={cy} r={3.8} fill="var(--y-text-strong)" />
      </svg>
    );
  }

  // =========================================================================
  // LATTICE MODE (Primitive vectors on Z^2 grid)
  // =========================================================================
  if (mode === 'lattice') {
    const allPts = [...dirs, ...emptyRays];
    const vp = computeLatticeViewport(allPts, width, height, compact);
    const { minX, maxX, minY, maxY, ox, oy, scale } = vp;
    const px = (x: number) => ox + x * scale;
    const py = (y: number) => oy - y * scale;

    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const showGrid = !compact && spanX <= 24 && spanY <= 24;
    const gridX: number[] = [];
    const gridY: number[] = [];
    if (showGrid) {
      for (let gx = minX; gx <= maxX; gx++) gridX.push(gx);
      for (let gy = minY; gy <= maxY; gy++) gridY.push(gy);
    }

    const vLen = Math.hypot(vertV[0], vertV[1]) || 1;
    const kvx = vertV[0] / vLen;
    const kvy = -vertV[1] / vLen;
    const kSpan = Math.hypot(width, height) * 0.45;
    const clipKer = () => {
      let tMin = -kSpan;
      let tMax = kSpan;
      const bounds = [
        [14, width - 14, ox, kvx],
        [14, height - 14, oy, kvy],
      ];
      for (const [lo, hi, o, d] of bounds) {
        if (Math.abs(d) < 1e-9) continue;
        const a = (lo - o) / d;
        const b = (hi - o) / d;
        tMin = Math.max(tMin, Math.min(a, b));
        tMax = Math.min(tMax, Math.max(a, b));
      }
      return { x1: ox + kvx * tMin, y1: oy + kvy * tMin, x2: ox + kvx * tMax, y2: oy + kvy * tMax };
    };
    const kerLine = !compact ? clipKer() : null;

    return (
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          maxHeight: compact ? 120 : 355,
          touchAction: onSetCharX ? 'none' : undefined,
        }}
        role="img"
        aria-label="Toric fan (primitive lattice vectors)"
        onMouseMove={handleSvgMouseMove}
        onClick={() => onClearPin?.()}
      >
        {gridX.map((gx) => (
          <line
            key={`gx-${gx}`}
            x1={px(gx)}
            y1={py(minY)}
            x2={px(gx)}
            y2={py(maxY)}
            stroke={gx === 0 ? 'var(--y-line-strong)' : 'var(--y-line)'}
            strokeWidth={gx === 0 ? 1.2 : 0.7}
            strokeDasharray={gx === 0 ? undefined : '2,2'}
          />
        ))}
        {gridY.map((gy) => (
          <line
            key={`gy-${gy}`}
            x1={px(minX)}
            y1={py(gy)}
            x2={px(maxX)}
            y2={py(gy)}
            stroke={gy === 0 ? 'var(--y-line-strong)' : 'var(--y-line)'}
            strokeWidth={gy === 0 ? 1.2 : 0.7}
            strokeDasharray={gy === 0 ? undefined : '2,2'}
          />
        ))}

        {kerLine && (
          <line
            x1={kerLine.x1}
            y1={kerLine.y1}
            x2={kerLine.x2}
            y2={kerLine.y2}
            stroke={isDraggingKer ? 'var(--y-accent)' : 'var(--y-finite)'}
            strokeWidth={isDraggingKer ? '1.8' : '1.25'}
            strokeDasharray="5,4"
            opacity={isDraggingKer ? '0.92' : '0.55'}
          />
        )}

        {emptyRays.map((er, i) => (
          <line
            key={`er-${i}`}
            x1={ox}
            y1={oy}
            x2={px(er.b)}
            y2={py(er.a)}
            stroke="var(--y-text-faint)"
            strokeWidth="1"
            strokeDasharray="3,3"
            opacity="0.6"
          />
        ))}

        {dirs.map((dir) => {
          const x2 = px(dir.b);
          const y2 = py(dir.a);
          const len = Math.hypot(x2 - ox, y2 - oy) || 1;
          const ux = (x2 - ox) / len;
          const uy = (y2 - oy) / len;
          const baseCol = roleColorForVec([dir.b, dir.a], charX);
          const dirHl = dir.items.some((it) => activeJ !== null && it.j === activeJ);
          const col = baseCol;
          const arrowBack = compact ? 5 : 7;
          const ax = x2 - ux * arrowBack;
          const ay = y2 - uy * arrowBack;
          const aw = compact ? 2.6 : 3.6;

          const count = dir.items.length;
          const perpX = -uy;
          const perpY = ux;

          return (
            <g key={`${dir.b},${dir.a}`}>
              <line
                x1={ox}
                y1={oy}
                x2={ax}
                y2={ay}
                stroke={col}
                strokeWidth={dirHl ? 3.0 : compact ? 1.7 : 2.1}
              />
              <polygon
                points={`${x2},${y2} ${ax - uy * aw},${ay + ux * aw} ${ax + uy * aw},${ay - ux * aw}`}
                fill={col}
              />

              {dir.items.map((it, idxInDir) => {
                const isHl = activeJ !== null && it.j === activeJ;
                const perRow = compact ? 6 : 5;
                const row = Math.floor(idxInDir / perRow);
                const colIdx = idxInDir % perRow;
                const inThisRow = Math.min(perRow, count - row * perRow);
                const step = compact ? 8.5 : 17.5;
                const along = (compact ? 9 : 16) + row * (compact ? 9 : 17);
                const across = (colIdx - (inThisRow - 1) / 2) * step;
                const bx = x2 + ux * along + perpX * across;
                const by = y2 + uy * along + perpY * across;
                const r = compact ? 3.8 : 8.2;

                return (
                  <g
                    key={it.idx}
                    className={`svg-vertex ${isHl ? 'is-hl' : ''}`}
                    data-j={it.j}
                    onMouseEnter={() => safeHoverJ(it.j)}
                    onMouseLeave={() => safeHoverJ(null)}
                    onClick={(e) => handleDotClick(e, it.j)}
                  >
                    {!compact && (
                      <title>{`t_${it.j}: v = (${dir.b}, ${dir.a}), d = ${it.d}`}</title>
                    )}
                    {isHl && (
                      <circle
                        cx={bx}
                        cy={by}
                        r={r + 4.2}
                        fill="none"
                        stroke="var(--y-text-strong)"
                        strokeWidth="2.4"
                        pointerEvents="none"
                      />
                    )}
                    <circle
                      className="dot-core"
                      cx={bx}
                      cy={by}
                      r={r}
                      fill={baseCol}
                    />
                    {!compact && (
                      <text
                        x={bx}
                        y={by + 3.6}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="700"
                        fill="var(--y-dot-fg)"
                        pointerEvents="none"
                      >
                        {it.d}
                      </text>
                    )}
                  </g>
                );
              })}

              {!compact && (showLabels || dirHl) && (() => {
                const rows = Math.ceil(count / 5);
                const labelOffset = 18 + rows * 18 + 10;
                const lx = Math.max(28, Math.min(width - 28, x2 + ux * labelOffset));
                const ly = Math.max(14, Math.min(height - 8, y2 + uy * labelOffset + 4));
                return (
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight={dirHl ? '700' : '600'}
                    fill={dirHl ? 'var(--y-text-strong)' : 'var(--y-text)'}
                    className={`mono ${onSetCharX ? 'fan-coord-label' : ''}`}
                    onClick={(e) => handleRayLabelClick(e, dir.b, dir.a)}
                  >
                    {onSetCharX && <title>{rayLabelTooltip}</title>}
                    ({dir.b},{dir.a})
                  </text>
                );
              })()}
            </g>
          );
        })}

        {kerLine && onSetCharX && (
          <>
            <g
              className={`ker-handle ${isDraggingKer ? 'is-dragging' : ''}`}
              data-testid="ker-handle-head"
              onPointerDown={(e) => startKerDrag(e, ox, oy, false)}
              onPointerMove={moveKerDrag}
              onPointerUp={endKerDrag}
              onPointerCancel={endKerDrag}
            >
              <title>{handleTooltip}</title>
              <circle cx={kerLine.x1} cy={kerLine.y1} r={15} fill="transparent" />
              <circle
                cx={kerLine.x1}
                cy={kerLine.y1}
                r={6.2}
                fill="var(--y-surface)"
                stroke={isDraggingKer ? 'var(--y-accent)' : 'var(--y-text-strong)'}
                strokeWidth="1.9"
              />
              <rect
                x={kerLine.x1 - 2.2}
                y={kerLine.y1 - 2.2}
                width={4.4}
                height={4.4}
                transform={`rotate(45 ${kerLine.x1} ${kerLine.y1})`}
                fill="var(--y-accent)"
              />
            </g>
            <g
              className={`ker-handle ${isDraggingKer ? 'is-dragging' : ''}`}
              data-testid="ker-handle-tail"
              onPointerDown={(e) => startKerDrag(e, ox, oy, true)}
              onPointerMove={moveKerDrag}
              onPointerUp={endKerDrag}
              onPointerCancel={endKerDrag}
            >
              <title>{tailTooltip}</title>
              <circle cx={kerLine.x2} cy={kerLine.y2} r={13} fill="transparent" />
              <circle
                cx={kerLine.x2}
                cy={kerLine.y2}
                r={4.2}
                fill="var(--y-surface)"
                stroke="var(--y-finite)"
                strokeWidth="1.6"
              />
            </g>
          </>
        )}

        <circle cx={ox} cy={oy} r={compact ? 2.6 : 4} fill="var(--y-text-strong)" />
      </svg>
    );
  }

  // =========================================================================
  // CIRCLE & UNIFORM MODES (Normalized length on a circle / equal-angle sectors)
  // =========================================================================
  const cx = width / 2;
  const cy = height / 2;
  const R = compact ? Math.min(width, height) * 0.36 : Math.min(width, height) * 0.37;

  const getTheta = (b: number, a: number) => {
    if (mode === 'uniform' && uniformAngles) {
      const found = uniformAngles.get(`${b},${a}`);
      if (found !== undefined) return found;
    }
    return Math.atan2(a, b);
  };

  // Place diamond handle on u_x = -v (canonical symplectic dual: det(u_x, -) = x, vertical zero side)
  const kerTheta = mode === 'uniform' ? -Math.PI / 2 : Math.atan2(-vertV[1], -vertV[0]);
  const kerUx = Math.cos(kerTheta);
  const kerUy = -Math.sin(kerTheta);

  const handleR = R + 12;
  const hxHead = cx + kerUx * handleR;
  const hyHead = cy + kerUy * handleR;
  const hxTail = cx - kerUx * handleR;
  const hyTail = cy - kerUy * handleR;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        maxHeight: compact ? 120 : 355,
        touchAction: onSetCharX ? 'none' : undefined,
      }}
      role="img"
      aria-label={mode === 'circle' ? 'Toric fan on unit circle' : 'Toric fan with uniform angles'}
      onMouseMove={handleSvgMouseMove}
      onClick={() => onClearPin?.()}
    >
      {!compact && (
        <>
          <line x1={cx - R - 18} y1={cy} x2={cx + R + 18} y2={cy} stroke="var(--y-line)" strokeWidth="0.85" strokeDasharray="3,3" />
          <line x1={cx} y1={cy - R - 18} x2={cx} y2={cy + R + 18} stroke="var(--y-line)" strokeWidth="0.85" strokeDasharray="3,3" />
          <line
            x1={cx - kerUx * (R + 18)}
            y1={cy - kerUy * (R + 18)}
            x2={cx + kerUx * (R + 18)}
            y2={cy + kerUy * (R + 18)}
            stroke={isDraggingKer ? 'var(--y-accent)' : 'var(--y-finite)'}
            strokeWidth={isDraggingKer ? '1.8' : '1.25'}
            strokeDasharray="5,4"
            opacity={isDraggingKer ? '0.92' : '0.6'}
          />
          {isDraggingKer && mode === 'circle' && orbit.map((it, idx) => (
            <circle
              key={`snap-${idx}`}
              cx={cx + Math.cos(it.theta + Math.PI) * handleR}
              cy={cy - Math.sin(it.theta + Math.PI) * handleR}
              r={it.isWall ? 2.6 : 1.7}
              fill={it.isWall ? 'var(--y-accent)' : 'var(--y-decor)'}
              opacity={0.75}
            />
          ))}
        </>
      )}
      <circle
        cx={cx}
        cy={cy}
        r={R}
        fill="none"
        stroke="var(--y-line-strong)"
        strokeWidth={mode === 'circle' ? 1.2 : 0.9}
        strokeDasharray={mode === 'uniform' ? '4,4' : undefined}
      />

      {emptyRays.map((er, i) => {
        const theta = getTheta(er.b, er.a);
        const ux = Math.cos(theta);
        const uy = -Math.sin(theta);
        return (
          <line
            key={`er-${i}`}
            x1={cx}
            y1={cy}
            x2={cx + ux * R}
            y2={cy + uy * R}
            stroke="var(--y-text-faint)"
            strokeWidth="1"
            strokeDasharray="3,3"
            opacity="0.55"
          />
        );
      })}

      {dirs.map((dir) => {
        const theta = getTheta(dir.b, dir.a);
        const ux = Math.cos(theta);
        const uy = -Math.sin(theta);
        const x2 = cx + ux * R;
        const y2 = cy + uy * R;
        const baseCol = roleColorForVec([dir.b, dir.a], charX);
        const dirHl = dir.items.some((it) => activeJ !== null && it.j === activeJ);
        const col = baseCol;
        const arrowBack = compact ? 5 : 7;
        const ax = x2 - ux * arrowBack;
        const ay = y2 - uy * arrowBack;
        const aw = compact ? 2.5 : 3.5;

        const count = dir.items.length;
        const minFrac = count >= 8 ? 0.2 : 0.34;
        const maxFrac = count >= 8 ? 0.88 : 0.82;
        const dotR = compact ? 3.5 : count >= 9 ? 6.6 : 8.1;
        const stepPx = count > 1 ? ((maxFrac - minFrac) * R) / (count - 1) : 28;
        const hitR = compact ? dotR : Math.min(dotR + 3, Math.max(dotR, stepPx * 0.48));

        return (
          <g key={`${dir.b},${dir.a}`}>
            <line
              x1={cx}
              y1={cy}
              x2={ax}
              y2={ay}
              stroke={col}
              strokeWidth={dirHl ? 3.0 : compact ? 1.6 : 2}
              pointerEvents="none"
            />
            <polygon
              points={`${x2},${y2} ${ax - uy * aw},${ay + ux * aw} ${ax + uy * aw},${ay - ux * aw}`}
              fill={col}
              pointerEvents="none"
            />

            {dir.items.map((it, idxInDir) => {
              const isHl = activeJ !== null && it.j === activeJ;
              const frac = count === 1 ? 0.62 : minFrac + ((maxFrac - minFrac) * idxInDir) / (count - 1);
              const bx = cx + ux * (R * frac);
              const by = cy + uy * (R * frac);

              return (
                <g
                  key={it.idx}
                  className={`svg-vertex ${isHl ? 'is-hl' : ''}`}
                  data-j={it.j}
                  onMouseEnter={() => safeHoverJ(it.j)}
                  onMouseLeave={() => safeHoverJ(null)}
                  onClick={(e) => handleDotClick(e, it.j)}
                >
                  {!compact && (
                    <title>{`t_${it.j}: v = (${dir.b}, ${dir.a}), d = ${it.d}`}</title>
                  )}
                  {!compact && <circle cx={bx} cy={by} r={hitR} fill="transparent" />}
                  {isHl && (
                    <circle
                      cx={bx}
                      cy={by}
                      r={dotR + 4.2}
                      fill="none"
                      stroke="var(--y-text-strong)"
                      strokeWidth="2.4"
                      pointerEvents="none"
                    />
                  )}
                  <circle
                    className="dot-core"
                    cx={bx}
                    cy={by}
                    r={dotR}
                    fill={baseCol}
                  />
                  {!compact && (
                    <text
                      x={bx}
                      y={by + (dotR < 7 ? 3.1 : 3.6)}
                      textAnchor="middle"
                      fontSize={dotR < 7 ? '9.2' : '10.5'}
                      fontWeight="700"
                      fill="var(--y-dot-fg)"
                      pointerEvents="none"
                    >
                      {it.d}
                    </text>
                  )}
                </g>
              );
            })}

            {!compact && (showLabels || dirHl) && (() => {
              const isOnKer = evalCharOnVec([dir.b, dir.a], charX).side === 'finite';
              const labelDist = isOnKer && onSetCharX ? R + 29 : R + 23;
              return (
                <g>
                  <text
                    x={cx + ux * labelDist}
                    y={cy + uy * (labelDist - 1) + 4}
                    textAnchor={Math.abs(ux) < 0.25 ? 'middle' : ux > 0 ? 'start' : 'end'}
                    fontSize="11.5"
                    fontWeight={dirHl ? '700' : '600'}
                    fill={dirHl ? 'var(--y-text-strong)' : 'var(--y-text)'}
                    className={`mono ${onSetCharX ? 'fan-coord-label' : ''}`}
                    onClick={(e) => handleRayLabelClick(e, dir.b, dir.a)}
                  >
                    {onSetCharX && <title>{rayLabelTooltip}</title>}
                    ({dir.b},{dir.a})
                  </text>
                </g>
              );
            })()}
          </g>
        );
      })}

      {!compact && onSetCharX && (
        <>
          <g
            className={`ker-handle ${isDraggingKer ? 'is-dragging' : ''}`}
            data-testid="ker-handle-head"
            onPointerDown={(e) => startKerDrag(e, cx, cy, false)}
            onPointerMove={moveKerDrag}
            onPointerUp={endKerDrag}
            onPointerCancel={endKerDrag}
          >
            <title>{handleTooltip}</title>
            <circle cx={hxHead} cy={hyHead} r={16} fill="transparent" />
            <circle
              cx={hxHead}
              cy={hyHead}
              r={6.2}
              fill="var(--y-surface)"
              stroke={isDraggingKer ? 'var(--y-accent)' : 'var(--y-text-strong)'}
              strokeWidth="1.9"
            />
            <rect
              x={hxHead - 2.2}
              y={hyHead - 2.2}
              width={4.4}
              height={4.4}
              transform={`rotate(45 ${hxHead} ${hyHead})`}
              fill="var(--y-accent)"
            />
          </g>
          <g
            className={`ker-handle ${isDraggingKer ? 'is-dragging' : ''}`}
            data-testid="ker-handle-tail"
            onPointerDown={(e) => startKerDrag(e, cx, cy, true)}
            onPointerMove={moveKerDrag}
            onPointerUp={endKerDrag}
            onPointerCancel={endKerDrag}
          >
            <title>{tailTooltip}</title>
            <circle cx={hxTail} cy={hyTail} r={14} fill="transparent" />
            <circle
              cx={hxTail}
              cy={hyTail}
              r={4.2}
              fill="var(--y-surface)"
              stroke="var(--y-finite)"
              strokeWidth="1.6"
            />
          </g>
        </>
      )}

      <circle cx={cx} cy={cy} r={compact ? 2.5 : 3.8} fill="var(--y-text-strong)" />
    </svg>
  );
}
