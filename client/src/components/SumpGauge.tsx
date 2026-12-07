export default function SumpGauge({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const tone = clamped < 30 ? 'low' : clamped < 55 ? 'mid' : 'high';
  return (
    <div className={`tank tank-${tone}`} aria-label={`Sump ${clamped}% full`}>
      <div className="tank-water" style={{ height: `${clamped}%` }} />
      <span className="tank-label">{clamped.toFixed(0)}%</span>
    </div>
  );
}
