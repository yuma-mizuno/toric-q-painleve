interface BoundaryDiagramProps {
  squares: number[];
  counts: number[];
  width?: number;
  height?: number;
}

export function BoundaryDiagram({
  squares,
  counts,
  width = 216,
  height = 114,
}: BoundaryDiagramProps) {
  const n = squares.length;
  const cx = width / 2;
  const cy = height / 2;

  if (n === 1) {
    const sq = squares[0];
    const cnt = counts[0] || 0;
    const isMinus2 = sq === -2;
    return (
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width, maxWidth: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Boundary cycle">
        <path
          d={`M ${cx} ${cy + 14} C ${cx - 48} ${cy - 36}, ${cx + 48} ${cy - 36}, ${cx} ${cy + 14}`}
          fill="none"
          stroke="var(--y-text-muted)"
          strokeWidth="1.6"
        />
        <circle
          cx={cx}
          cy={cy + 14}
          r="11.5"
          fill={isMinus2 ? 'var(--y-surface)' : 'var(--y-panel-strong)'}
          stroke="var(--y-text-strong)"
          strokeWidth="1.5"
        />
        {!isMinus2 && (
          <text x={cx} y={cy + 18} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--y-text-strong)">
            {-sq}
          </text>
        )}
        {cnt > 0 && (
          <text x={cx} y={cy + 38} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--y-accent-strong)">
            {cnt}
          </text>
        )}
      </svg>
    );
  }

  const rx = Math.min(72, 24 + 5.5 * n);
  const ry = Math.min(28, 13 + 2.1 * n);

  // Sample arc-length parameterization clockwise from leftmost point
  const samples = 360;
  const lengths = [0];
  const pt = (theta: number): [number, number] => [cx - rx * Math.cos(theta), cy - ry * Math.sin(theta)];
  for (let i = 1; i <= samples; i++) {
    const [x0, y0] = pt((2 * Math.PI * (i - 1)) / samples);
    const [x1, y1] = pt((2 * Math.PI * i) / samples);
    lengths.push(lengths[i - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  const totalLen = lengths[samples];

  const nodeR = Math.min(10.5, Math.max(5.4, (totalLen / n) * 0.42));
  const labelFont = nodeR < 7 ? 8.2 : nodeR < 8.5 ? 9.5 : 11;
  const labelOffset = nodeR + (nodeR < 7 ? 7.5 : 8.5);

  const nodes = squares.map((sq, idx) => {
    const target = (totalLen * idx) / n;
    let lo = 0, hi = samples;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const theta = (2 * Math.PI * lo) / samples;
    const [x, y] = pt(theta);
    // Outward normal for e_j label
    const nx = -Math.cos(theta) / rx;
    const ny = -Math.sin(theta) / ry;
    const norm = Math.hypot(nx, ny) || 1;
    const lx = x + (nx / norm) * labelOffset;
    const ly = y + (ny / norm) * labelOffset;
    return { x, y, lx, ly, sq, cnt: counts[idx] || 0 };
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width, maxWidth: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Boundary cycle">
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="var(--y-text-muted)" strokeWidth="1.5" />
      {nodes.map((nd, idx) => {
        const isMinus2 = nd.sq === -2;
        return (
          <g key={idx}>
            <circle
              cx={nd.x}
              cy={nd.y}
              r={nodeR}
              fill={isMinus2 ? 'var(--y-surface)' : 'var(--y-panel-strong)'}
              stroke="var(--y-text-strong)"
              strokeWidth="1.4"
            />
            {!isMinus2 && (
              <text x={nd.x} y={nd.y + labelFont * 0.36} textAnchor="middle" fontSize={labelFont} fontWeight="700" fill="var(--y-text-strong)">
                {-nd.sq}
              </text>
            )}
            {nd.cnt > 0 && (
              <text x={nd.lx} y={nd.ly + labelFont * 0.36} textAnchor="middle" fontSize={labelFont} fontWeight="700" fill="var(--y-accent-strong)">
                {nd.cnt}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
