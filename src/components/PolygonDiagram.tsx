import { useEffect, useMemo, useRef, useState } from 'react';
import type { Seed, Vec2 } from '../types';
import {
  applySL2,
  computePolygon,
  evalCharOnVec,
  reduceBasisSL2,
  STD_CHAR,
  transformCharToView,
} from '../math/seed';
import type { MutationAnimInfo } from './FanDiagram';

interface PolygonDiagramProps {
  seed: Seed;
  charX?: Vec2;
  activeJ?: number | null;
  onHoverJ?: (j: number | null) => void;
  onClickJ?: (j: number, target?: EventTarget | null) => void;
  onClearPin?: () => void;
  mutationMode?: boolean;
  lang?: 'ja' | 'en';
  useReduced?: boolean;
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

function roleColorForVec(v: Vec2, charX: Vec2): string {
  const ev = evalCharOnVec(v, charX);
  if (ev.side === 'zero') return 'var(--y-origin)';
  if (ev.side === 'inf') return 'var(--y-inf)';
  return 'var(--y-finite)';
}

interface InterpSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  idx: number;
  j: number;
  color: string;
  isClicked: boolean;
}

/**
 * Construct the exact closed convex polygon formed by linearly interpolating
 * each directed edge vector E_i(p) = (1 - p) d_i v_i + p d'_i v'_i.
 * Because sum E_i(p) = 0 identically for all p in [0, 1], sorting nonzero E_i(p)
 * by counter-clockwise angle yields a strictly continuous 1-parameter family of
 * closed convex polygons synced with the fan mutation.
 */
function buildInterpolatedPolygon(anim: MutationAnimInfo, p: number) {
  const { prevSeed, nextSeed, prevCharX, nextCharX, vertexIdx } = anim;

  interface EdgeVec {
    idx: number;
    j: number;
    ex: number;
    ey: number;
    len: number;
    theta: number;
    color: string;
    isClicked: boolean;
  }

  const edges: EdgeVec[] = [];
  for (let idx = 0; idx < nextSeed.length; idx++) {
    const [b1, a1, d1] = prevSeed[idx];
    const [b2, a2, d2] = nextSeed[idx];
    const ex = (1 - p) * (d1 * b1) + p * (d2 * b2);
    const ey = (1 - p) * (d1 * a1) + p * (d2 * a2);
    const len = Math.hypot(ex, ey);
    if (len < 1e-5) continue;

    const isClicked = idx === vertexIdx;
    const flipAt = isClicked ? d1 / Math.max(1e-9, d1 + d2) : 0.5;
    const color =
      p < flipAt
        ? roleColorForVec([b1, a1], prevCharX)
        : roleColorForVec([b2, a2], nextCharX);

    edges.push({
      idx,
      j: idx + 1,
      ex,
      ey,
      len,
      theta: Math.atan2(ey, ex),
      color,
      isClicked,
    });
  }

  // Sort CCW by angle, then group parallel (same-direction) edges
  edges.sort((u, v) => u.theta - v.theta || v.len - u.len || u.j - v.j);

  const groups: EdgeVec[][] = [];
  for (const e of edges) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].theta - e.theta) < 1e-4) {
      last.push(e);
    } else {
      groups.push([e]);
    }
  }
  // Merge wrap-around near +-pi if needed
  if (groups.length > 1) {
    const firstTheta = groups[0][0].theta;
    const lastTheta = groups[groups.length - 1][0].theta;
    if (Math.abs(lastTheta - firstTheta - Math.PI * 2) < 1e-4) {
      groups[0].push(...groups.pop()!);
    }
  }

  for (const g of groups) {
    g.sort((u, v) => v.len - u.len || u.j - v.j);
  }

  const corners: Vec2[] = [];
  const marks: Vec2[] = [];
  const segments: InterpSegment[] = [];
  let x = 0;
  let y = 0;

  for (const g of groups) {
    corners.push([x, y]);
    g.forEach((e, pos) => {
      if (pos > 0) marks.push([x, y]);
      const nx = x + e.ex;
      const ny = y + e.ey;
      segments.push({
        x1: x,
        y1: y,
        x2: nx,
        y2: ny,
        idx: e.idx,
        j: e.j,
        color: e.color,
        isClicked: e.isClicked,
      });
      x = nx;
      y = ny;
    });
  }

  return { corners, marks, segments };
}

export function PolygonDiagram({
  seed,
  charX = STD_CHAR,
  activeJ = null,
  onHoverJ,
  onClickJ,
  onClearPin,
  mutationMode = false,
  lang = 'ja',
  useReduced = false,
  compact = false,
  width = 300,
  height = 240,
  mutationAnim = null,
}: PolygonDiagramProps) {
  const [animProgress, setAnimProgress] = useState<number | null>(null);
  const [animSeq, setAnimSeq] = useState<number>(0);

  // Suppress accidental hover on an edge that slides under a stationary cursor after mutation
  const clickPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressHoverRef = useRef<boolean>(false);

  const safeHoverJ = (j: number | null) => {
    if (j !== null && suppressHoverRef.current) return;
    onHoverJ?.(j);
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!suppressHoverRef.current) return;
    const prev = clickPosRef.current;
    if (!prev || Math.hypot(e.clientX - prev.x, e.clientY - prev.y) >= 4) {
      suppressHoverRef.current = false;
      clickPosRef.current = null;
    }
  };

  const handleEdgeClick = (e: React.MouseEvent, j: number) => {
    e.stopPropagation();
    if (!onClickJ) return;
    if (mutationMode) {
      clickPosRef.current = { x: e.clientX, y: e.clientY };
      suppressHoverRef.current = true;
      onHoverJ?.(null);
    }
    onClickJ(j, e.currentTarget);
  };

  useEffect(() => {
    if (compact || useReduced || !mutationAnim || mutationAnim.seq === 0) {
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
  }, [mutationAnim, compact, useReduced]);

  const isAnimating =
    animProgress !== null && !useReduced && mutationAnim !== null && mutationAnim.seq === animSeq;

  const { effectiveSeed, effectiveCharX } = useMemo(() => {
    if (!useReduced) return { effectiveSeed: seed, effectiveCharX: charX };
    const redMat = reduceBasisSL2(seed);
    return {
      effectiveSeed: applySL2(seed, redMat),
      effectiveCharX: transformCharToView(charX, redMat),
    };
  }, [seed, charX, useReduced]);

  const poly = useMemo(() => computePolygon(effectiveSeed), [effectiveSeed]);

  // =========================================================================
  // ANIMATION FRAME (320ms): Continuous convex polygon edge-vector morph
  // =========================================================================
  if (isAnimating && mutationAnim) {
    const interp = buildInterpolatedPolygon(mutationAnim, animProgress!);
    if (interp.corners.length >= 2) {
      const xs = interp.corners.map((p) => p[0]);
      const ys = interp.corners.map((p) => p[1]);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      const pad = 26;
      const spanX = Math.max(1e-6, maxX - minX);
      const spanY = Math.max(1e-6, maxY - minY);
      const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
      const ox = width / 2 - (scale * (minX + maxX)) / 2;
      const oy = height / 2 + (scale * (minY + maxY)) / 2;
      const px = (x: number) => ox + x * scale;
      const py = (y: number) => oy - y * scale;

      const polyPts = interp.corners
        .map(([x, y]) => `${px(x).toFixed(2)},${py(y).toFixed(2)}`)
        .join(' ');

      return (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block', maxHeight: 275 }}
          role="img"
          aria-label="Decorated Newton polygon mutating"
        >
          <polygon
            points={polyPts}
            fill="color-mix(in srgb, var(--y-accent) 11%, transparent)"
            stroke="none"
          />

          {interp.segments.map((seg) => (
            <line
              key={seg.idx}
              x1={px(seg.x1)}
              y1={py(seg.y1)}
              x2={px(seg.x2)}
              y2={py(seg.y2)}
              stroke={seg.color}
              strokeWidth={seg.isClicked ? 3.5 : 2.3}
              strokeLinecap="round"
            />
          ))}

          {interp.corners.map(([x, y], idx) => (
            <circle key={`c-${idx}`} cx={px(x)} cy={py(y)} r={3.2} fill="var(--y-text-strong)" />
          ))}

          {interp.marks.map(([x, y], idx) => (
            <circle
              key={`m-${idx}`}
              cx={px(x)}
              cy={py(y)}
              r={3.6}
              fill="var(--y-surface)"
              stroke="var(--y-text-strong)"
              strokeWidth={1.5}
            />
          ))}
        </svg>
      );
    }
  }

  // =========================================================================
  // STATIC INTERACTIVE POLYGON
  // =========================================================================
  const xs = poly.corners.map((p) => p[0]);
  const ys = poly.corners.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const pad = compact ? 14 : 26;
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
  const ox = width / 2 - (scale * (minX + maxX)) / 2;
  const oy = height / 2 + (scale * (minY + maxY)) / 2;
  const px = (x: number) => ox + x * scale;
  const py = (y: number) => oy - y * scale;

  const showGridDots = !compact && spanX * spanY <= 400;
  const gridDots: Array<[number, number]> = [];
  if (showGridDots) {
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gy = minY; gy <= maxY; gy++) {
        gridDots.push([gx, gy]);
      }
    }
  }

  const polyPts = poly.corners.map(([x, y]) => `${px(x).toFixed(2)},${py(y).toFixed(2)}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxHeight: compact ? 120 : 275 }}
      role="img"
      aria-label="Decorated Newton polygon"
      onMouseMove={handleSvgMouseMove}
      onClick={() => onClearPin?.()}
    >
      {gridDots.map(([gx, gy], idx) => (
        <circle
          key={idx}
          cx={px(gx)}
          cy={py(gy)}
          r={1.45}
          fill="var(--y-line-strong)"
        />
      ))}

      <polygon
        points={polyPts}
        fill="color-mix(in srgb, var(--y-accent) 11%, transparent)"
        stroke="none"
      />

      {poly.segments.map((seg) => {
        const isHl = activeJ !== null && seg.j === activeJ;
        const sideColor = roleColorForVec([seg.b, seg.a], effectiveCharX);
        return (
          <g
            key={seg.idx}
            data-j={seg.j}
            onMouseEnter={() => safeHoverJ(seg.j)}
            onMouseLeave={() => safeHoverJ(null)}
            onClick={(e) => handleEdgeClick(e, seg.j)}
            style={{ cursor: onClickJ || onHoverJ ? 'pointer' : 'default' }}
          >
            {!compact && onClickJ && (
              <title>
                {mutationMode
                  ? lang === 'ja'
                    ? `t_${seg.j} (${seg.b}, ${seg.a}), d=${seg.d}: クリックで変異 μ_${seg.j}`
                    : `t_${seg.j} (${seg.b}, ${seg.a}), d=${seg.d}: click to mutate μ_${seg.j}`
                  : lang === 'ja'
                    ? `t_${seg.j} (${seg.b}, ${seg.a}), d=${seg.d}: クリックで強調を保持`
                    : `t_${seg.j} (${seg.b}, ${seg.a}), d=${seg.d}: click to pin highlight`}
              </title>
            )}
            {!compact && (
              <line
                x1={px(seg.x1)}
                y1={py(seg.y1)}
                x2={px(seg.x2)}
                y2={py(seg.y2)}
                stroke="transparent"
                strokeWidth="12"
              />
            )}
            {isHl && !compact && (
              <line
                x1={px(seg.x1)}
                y1={py(seg.y1)}
                x2={px(seg.x2)}
                y2={py(seg.y2)}
                stroke="var(--y-text-strong)"
                strokeWidth={7.2}
                strokeLinecap="round"
                opacity={0.22}
                pointerEvents="none"
              />
            )}
            <line
              x1={px(seg.x1)}
              y1={py(seg.y1)}
              x2={px(seg.x2)}
              y2={py(seg.y2)}
              stroke={compact ? 'var(--y-text-strong)' : sideColor}
              strokeWidth={isHl ? 4.8 : compact ? 1.8 : 2.3}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {poly.corners.map(([x, y], idx) => (
        <circle
          key={`c-${idx}`}
          cx={px(x)}
          cy={py(y)}
          r={compact ? 2.3 : 3.2}
          fill="var(--y-text-strong)"
          pointerEvents="none"
        />
      ))}

      {poly.marks.map(([x, y], idx) => (
        <circle
          key={`m-${idx}`}
          cx={px(x)}
          cy={py(y)}
          r={compact ? 2.4 : 3.6}
          fill="var(--y-surface)"
          stroke="var(--y-text-strong)"
          strokeWidth={compact ? 1.1 : 1.5}
          pointerEvents="none"
        />
      ))}
    </svg>
  );
}
