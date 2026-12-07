import { istDateTime, litres } from '../format';

interface Props {
  readings: { levelL: number; recordedAt: string }[];
  capacityL: number;
}

/** Lightweight dependency-free SVG area chart of sump level over time. */
export default function SumpChart({ readings, capacityL }: Props) {
  if (readings.length < 2) return <p className="muted">Log at least two readings to see the trend.</p>;
  const W = 640;
  const H = 200;
  const pad = { l: 44, r: 12, t: 12, b: 26 };
  const t0 = +new Date(readings[0].recordedAt);
  const t1 = +new Date(readings[readings.length - 1].recordedAt);
  const x = (iso: string) => pad.l + ((+new Date(iso) - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r);
  const y = (l: number) => pad.t + (1 - l / capacityL) * (H - pad.t - pad.b);
  const line = readings.map((r, i) => `${i ? 'L' : 'M'}${x(r.recordedAt).toFixed(1)},${y(r.levelL).toFixed(1)}`).join(' ');
  const area = `${line} L${x(readings[readings.length - 1].recordedAt)},${y(0)} L${x(readings[0].recordedAt)},${y(0)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const days = Math.round((t1 - t0) / 86400000);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Sump level over time">
      <defs>
        <linearGradient id="water" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(capacityL * t)} y2={y(capacityL * t)} className="grid" />
          <text x={pad.l - 6} y={y(capacityL * t) + 4} textAnchor="end" className="axis">
            {litres(capacityL * t)}
          </text>
        </g>
      ))}
      <rect x={pad.l} y={y(capacityL * 0.3)} width={W - pad.l - pad.r} height={y(0) - y(capacityL * 0.3)} className="danger-zone" />
      <path d={area} fill="url(#water)" />
      <path d={line} fill="none" stroke="#0284c7" strokeWidth={2.2} strokeLinejoin="round" />
      {readings.map((r) => (
        <circle key={r.recordedAt} cx={x(r.recordedAt)} cy={y(r.levelL)} r={2.6} fill="#0369a1">
          <title>{`${litres(r.levelL)} · ${istDateTime(r.recordedAt)}`}</title>
        </circle>
      ))}
      <text x={pad.l} y={H - 6} className="axis">{days} days ago</text>
      <text x={W - pad.r} y={H - 6} textAnchor="end" className="axis">now</text>
    </svg>
  );
}
