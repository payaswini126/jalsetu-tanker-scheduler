import { useEffect, useRef, useState } from 'react';

export type Mood = 'happy' | 'calm' | 'worried' | 'panic';

/** "Boondu", the JalSetu water drop. Pure SVG; googly pupils follow the cursor, it blinks and bobs (CSS, reduced-motion aware). */
export default function Mascot({ size = 120, mood = 'happy', className = '' }: { size?: number; mood?: Mood; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.6);
        const d = Math.max(1, Math.hypot(dx, dy));
        setLook({ x: (dx / d) * 3.2, y: (dy / d) * 3.2 });
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  const mouth = {
    happy: <path d="M48 104 Q60 117 72 104" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
    calm: <path d="M50 106 Q60 112 70 106" fill="none" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />,
    worried: <path d="M50 110 Q60 102 70 110" fill="none" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />,
    panic: <ellipse cx="60" cy="108" rx="6" ry="7.5" fill="#111" />,
  }[mood];

  return (
    <svg ref={ref} className={`mascot mood-${mood} ${className}`} width={size} height={size * 1.12} viewBox="0 0 120 134" role="img" aria-label="Boondu the water drop mascot">
      <defs>
        <linearGradient id="drop-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9FF0EC" />
          <stop offset="100%" stopColor="#6FA8F5" />
        </linearGradient>
      </defs>
      <g className="mascot-body">
        <ellipse cx="60" cy="129" rx="30" ry="4" fill="#111" opacity="0.12" className="mascot-shadow" />
        <path d="M60 6 C60 6 106 58 106 86 A46 46 0 0 1 14 86 C14 58 60 6 60 6Z" fill="url(#drop-fill)" stroke="#111" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M34 72 Q36 56 48 42" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
        <circle cx="31" cy="99" r="6" fill="#F7A8D8" opacity="0.85" />
        <circle cx="89" cy="99" r="6" fill="#F7A8D8" opacity="0.85" />
        <g className="mascot-eyes">
          <circle cx="45" cy="86" r="11" fill="#fff" stroke="#111" strokeWidth="3" />
          <circle cx="75" cy="86" r="11" fill="#fff" stroke="#111" strokeWidth="3" />
          <circle cx={45 + look.x} cy={87 + look.y} r="5" fill="#111" />
          <circle cx={75 + look.x} cy={87 + look.y} r="5" fill="#111" />
          <circle cx={43.5 + look.x} cy={85 + look.y} r="1.6" fill="#fff" />
          <circle cx={73.5 + look.x} cy={85 + look.y} r="1.6" fill="#fff" />
        </g>
        {mood === 'panic' && <path d="M98 40 q4 8 0 12 q-4 -4 0 -12z" fill="#6FA8F5" stroke="#111" strokeWidth="2" className="sweat" />}
        {mouth}
      </g>
    </svg>
  );
}
