import { motion } from 'framer-motion';
import { CountUp } from './Motion';

/** Animated sump tank: water rises to the fill level, two waves roll on top, bubbles drift up. */
export default function SumpGauge({ pct, size = 'md' }: { pct: number; size?: 'md' | 'lg' }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const tone = clamped < 30 ? 'low' : clamped < 55 ? 'mid' : 'high';
  const H = 220;
  const top = 14 + (1 - clamped / 100) * (H - 28);
  return (
    <div className={`sump sump-${tone} sump-${size}`} role="img" aria-label={`Sump ${clamped.toFixed(0)}% full`}>
      <svg viewBox={`0 0 160 ${H}`} preserveAspectRatio="none" aria-hidden>
        <defs>
          <clipPath id="sump-clip">
            <rect x="6" y="6" width="148" height={H - 12} rx="34" />
          </clipPath>
        </defs>
        <rect x="6" y="6" width="148" height={H - 12} rx="34" className="sump-glass" />
        <g clipPath="url(#sump-clip)">
          <motion.g initial={{ y: H }} animate={{ y: top }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}>
            <g className="wave wave-back">
              <path d="M0 8 Q20 0 40 8 T80 8 T120 8 T160 8 T200 8 T240 8 T280 8 T320 8 V400 H0 Z" />
            </g>
            <g className="wave wave-front">
              <path d="M0 10 Q20 2 40 10 T80 10 T120 10 T160 10 T200 10 T240 10 T280 10 T320 10 V400 H0 Z" />
            </g>
            <circle className="bubble b1" cx="40" cy="120" r="4" />
            <circle className="bubble b2" cx="95" cy="160" r="3" />
            <circle className="bubble b3" cx="120" cy="90" r="5" />
          </motion.g>
        </g>
        {[0.25, 0.5, 0.75].map((t) => (
          <line key={t} x1="132" x2="148" y1={14 + (1 - t) * (H - 28)} y2={14 + (1 - t) * (H - 28)} className="sump-tick" />
        ))}
        <rect x="6" y="6" width="148" height={H - 12} rx="34" className="sump-outline" />
      </svg>
      <span className="sump-label">
        <CountUp value={clamped} format={(n) => `${n}%`} />
      </span>
    </div>
  );
}
