import { animate, motion, useInView, useReducedMotion, type HTMLMotionProps, type Variants } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export const EASE = [0.22, 1, 0.36, 1] as const;

export const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } };
export const rise: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.98, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.7, ease: EASE } },
};

/** Container that reveals its <Item> children with a stagger when scrolled into view. */
export function Reveal({ children, className, as = 'div', ...rest }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'ul' } & HTMLMotionProps<'div'>) {
  const Comp = motion[as] as typeof motion.div;
  const ref = useRef<HTMLDivElement>(null);
  // animate (not whileInView) so children that mount after data loads still pick up the "show" state
  const inView = useInView(ref, { once: true, amount: 0.05 });
  return (
    <Comp ref={ref} className={className} variants={stagger} initial="hidden" animate={inView ? 'show' : 'hidden'} {...rest}>
      {children}
    </Comp>
  );
}

/** A revealable tile with a springy hover lift + tiny tilt. */
export function Tile({ children, className = '', lift = true, ...rest }: { children: ReactNode; className?: string; lift?: boolean } & HTMLMotionProps<'div'>) {
  return (
    <motion.div
      className={className}
      variants={rise}
      whileHover={lift ? { y: -6, rotate: -0.6, transition: { type: 'spring', stiffness: 320, damping: 18 } } : undefined}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Animated number that counts up from its previous value. */
export function CountUp({ value, format = (n: number) => Math.round(n).toLocaleString('en-IN'), duration = 1.2, decimals = 0 }: { value: number; format?: (n: number) => string; duration?: number; decimals?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const c = animate(from.current, value, { duration, ease: EASE, onUpdate: (v) => setShown(v) });
    from.current = value;
    return () => c.stop();
  }, [value, reduce, duration]);
  return <span className="num">{format(Number(shown.toFixed(decimals)))}</span>;
}

/** Floating sticker tag; tilt via --r. */
export function Sticker({ children, tone = 'lime', tilt = -4, float = false, className = '' }: { children: ReactNode; tone?: string; tilt?: number; float?: boolean; className?: string }) {
  return (
    <span className={`sticker tone-${tone} ${float ? 'float' : ''} ${className}`} style={{ ['--r' as string]: `${tilt}deg` }}>
      {children}
    </span>
  );
}

/** Small monospace HUD/telemetry label. */
export function Hud({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`hud ${className}`}>{children}</span>;
}

/** Headline whose words fade + rise + blur in one after another. */
export function AppearText({ text, className = '', as = 'h1', delay = 0 }: { text: ReactNode[]; className?: string; as?: 'h1' | 'h2' | 'p'; delay?: number }) {
  const Comp = motion[as] as typeof motion.h1;
  return (
    <Comp className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: delay } } }}>
      {text.map((w, i) =>
        w === null ? (
          <br key={i} />
        ) : (
          <motion.span key={i} className="appear-word" variants={rise}>
            {w}
          </motion.span>
        ),
      )}
    </Comp>
  );
}

/** Fixed-position "scroll to continue" cue that fades away once the user scrolls. */
export function ScrollCue({ label = 'Scroll to continue' }: { label?: string }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(window.scrollY > 40);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <div className={`scroll-cue ${hidden ? 'gone' : ''}`} aria-hidden>
      <span className="hud">{label}</span>
      <span className="scroll-cue-line" />
    </div>
  );
}
