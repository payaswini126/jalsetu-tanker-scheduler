import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

interface Props<T extends string> {
  id: string;
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel?: string;
  radio?: boolean;
  size?: 'md' | 'lg';
}

/** Segmented pill toggle with a springy sliding indicator. */
export default function PillTabs<T extends string>({ id, options, value, onChange, ariaLabel, radio = false, size = 'md' }: Props<T>) {
  return (
    <div className={`pills pills-${size}`} role={radio ? 'radiogroup' : 'tablist'} aria-label={ariaLabel}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value || 'all'}
            type="button"
            className={on ? 'on' : ''}
            role={radio ? 'radio' : 'tab'}
            aria-checked={radio ? on : undefined}
            aria-selected={radio ? undefined : on}
            onClick={() => onChange(o.value)}
          >
            {on && <motion.span layoutId={`pill-${id}`} className="pill-ind" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className="pill-label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
