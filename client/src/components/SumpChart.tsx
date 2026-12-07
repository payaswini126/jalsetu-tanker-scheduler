import { motion } from 'framer-motion';
import { istDateTime, litres } from '../format';

interface Props {
  readings: { levelL: number; recordedAt: string }[];
  capacityL: number;
}

/** Dependency-free SVG area chart of sump level over time; the line draws itself in. */
export default function SumpChart({ readings, capacityL }: Props) {
  if (readings.length < 2) return <p className="muted">Log at least two readings to see the trend.</p>;
  const W = 640;
  const H = 220;
  const pad = { l: 48, r: 14, t: 14, b: 28 };
  const t0 = +new Date(readings[0].recordedAt);
  const t1 = +new Date(readings[readings.length - 1].recordedAt);
  const x = (iso: string) => pad.l + ((+new Date(iso) - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r);
  const y = (l: number) => pad.t + (1 - l / capacityL) * (H - pad.t - pad.b);
  const line = readings.map((r, i) => `${i ? 'L' : 'M'}${x(r.recordedAt).toFixed(1)},${y(r.levelL).toFixed(1)}`).join(' ');
  const area = `${line} L${x(readings[readings.length - 1].recordedAt)},${y(0)} L${x(readings[0].recordedAt)},${y(0)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const days = Math.round((t1 - t0) / 86400000);
  const last = readings[readings.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Sump level over time">
      <defs>
        <linearGradient id="water" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#6FA8F5" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#7FE3E0" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <rect x={pad.l} y={y(capacityL * 0.3)} width={W - pad.l - pad.r} height={y(0) - y(capacityL * 0.3)} rx="12" className="danger-zone" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(capacityL * t)} y2={y(capacityL * t)} className="grid" />
          <text x={pad.l - 8} y={y(capacityL * t) + 4} textAnchor="end" className="axis">
            {litres(capacityL * t)}
          </text>
        </g>
      ))}
      <motion.path d={area} fill="url(#water)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.8 }} />
      <path d={line} pathLength={1} className="draw-line" fill="none" stroke="#111" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      {readings.map((r, i) => (
        <motion.circle
          key={r.recordedAt}
          cx={x(r.recordedAt)}
          cy={y(r.levelL)}
          r={3.4}
          className="pt"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3 + (i / readings.length) * 1.3, type: 'spring', stiffness: 400, damping: 15 }}
        >
          <title>{`${litres(r.levelL)} · ${istDateTime(r.recordedAt)}`}</title>
        </motion.circle>
      ))}
      <circle cx={x(last.recordedAt)} cy={y(last.levelL)} r={8} className="pt-now" />
      <text x={pad.l} y={H - 6} className="axis">{days} days ago</text>
      <text x={W - pad.r} y={H - 6} textAnchor="end" className="axis">now</text>
    </svg>
  );
}

/** 14-day calendar grid: one coloured circle per day, sized and tinted by that day's closing sump level. */
export function SumpCalendar({ readings, capacityL }: Props) {
  const byDay = new Map<string, number>();
  for (const r of readings) {
    const d = new Date(+new Date(r.recordedAt) + 5.5 * 3600000).toISOString().slice(0, 10);
    byDay.set(d, r.levelL);
  }
  const days = [...byDay.entries()].slice(-14);
  if (days.length === 0) return <p className="muted">No readings yet.</p>;
  return (
    <div className="cal">
      {days.map(([d, l], i) => {
        const pct = Math.round((l / capacityL) * 100);
        const tone = pct < 30 ? 'low' : pct < 55 ? 'mid' : 'high';
        const date = new Date(d + 'T00:00:00Z');
        return (
          <motion.div
            key={d}
            className={`cal-day tone-${tone}`}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.04, type: 'spring', stiffness: 360, damping: 20 }}
            title={`${d}: ${litres(l)} (${pct}%)`}
          >
            <small>{date.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</small>
            <span className="cal-dot" style={{ ['--p' as string]: `${Math.max(18, pct)}%` }}>{date.getUTCDate()}</span>
            <small className="cal-pct">{pct}%</small>
          </motion.div>
        );
      })}
    </div>
  );
}
