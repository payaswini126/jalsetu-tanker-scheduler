import { useEffect, useRef } from 'react';

/**
 * Interactive canvas hero: candy-coloured droplets rain into a sump that slowly fills.
 * Moving the pointer pushes drops away and ripples the water surface; click/drag splashes new drops.
 * Pauses when off-screen or the tab is hidden; renders a single still frame for prefers-reduced-motion.
 */
const COLORS = ['#7FE3E0', '#6FA8F5', '#A99BF0', '#BDEFD5', '#F7A8D8', '#DFFF3A'];

interface Drop { x: number; y: number; vx: number; vy: number; r: number; c: string }

export default function WaterHero({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, raf = 0, running = false, t = 0;
    let level = 0.28; // fraction of height filled
    const N = 64;
    let springs: { h: number; v: number }[] = [];
    const drops: Drop[] = [];
    const pointer = { x: -999, y: -999, down: false };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      springs = Array.from({ length: N }, () => ({ h: 0, v: 0 }));
    };
    const spawn = (x = Math.random() * W, y = -10, burst = false) => {
      drops.push({
        x, y,
        vx: burst ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 0.4,
        vy: burst ? -Math.random() * 5 - 1 : Math.random() * 1.5 + 1,
        r: Math.random() * 5 + 4,
        c: COLORS[(Math.random() * COLORS.length) | 0],
      });
      if (drops.length > 140) drops.shift();
    };
    const surfaceY = () => H * (1 - level);
    const poke = (x: number, f: number) => {
      const i = Math.round((x / W) * (N - 1));
      if (springs[i]) springs[i].v += f;
    };

    const drawDrop = (d: Drop) => {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.atan2(d.vx, d.vy) * -1);
      ctx.beginPath();
      ctx.moveTo(0, -d.r * 1.9);
      ctx.bezierCurveTo(d.r * 0.9, -d.r * 0.6, d.r, d.r * 0.2, d.r, d.r * 0.35);
      ctx.arc(0, d.r * 0.35, d.r, 0, Math.PI);
      ctx.bezierCurveTo(-d.r, d.r * 0.2, -d.r * 0.9, -d.r * 0.6, 0, -d.r * 1.9);
      ctx.fillStyle = d.c;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#111';
      ctx.stroke();
      ctx.restore();
    };

    const frame = () => {
      t++;
      ctx.clearRect(0, 0, W, H);
      if (!reduce && t % 9 === 0) spawn();
      // springs
      for (const s of springs) { s.v += -0.025 * s.h - 0.03 * s.v; s.h += s.v; }
      for (let k = 0; k < 2; k++) for (let i = 1; i < N - 1; i++) {
        springs[i].v += 0.02 * (springs[i - 1].h + springs[i + 1].h - 2 * springs[i].h);
      }
      const sy = surfaceY();
      // pointer ripple
      if (pointer.x > 0 && Math.abs(pointer.y - sy) < 60) poke(pointer.x, (pointer.y - sy) * 0.02);
      // drops
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        const dx = d.x - pointer.x, dy = d.y - pointer.y, dist = Math.hypot(dx, dy);
        if (dist < 90 && dist > 0) { d.vx += (dx / dist) * 0.6; d.vy += (dy / dist) * 0.3; }
        d.vy += 0.12; d.vx *= 0.98;
        d.x += d.vx; d.y += d.vy;
        if (d.y > sy - 2) {
          poke(d.x, d.vy * 0.9 + d.r * 0.2);
          drops.splice(i, 1);
          level = Math.min(0.62, level + 0.0009);
          continue;
        }
        drawDrop(d);
      }
      if (level >= 0.62) level = 0.3; // gently "drain" and start filling again
      // water body with wave
      const step = W / (N - 1);
      const path = (off: number, amp: number) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let i = 0; i < N; i++) {
          const x = i * step;
          const y = sy + springs[i].h + Math.sin(i * 0.35 + t * 0.03 + off) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
      };
      path(2, 6); ctx.fillStyle = 'rgba(169,155,240,0.55)'; ctx.fill();
      path(0, 4); ctx.fillStyle = 'rgba(111,168,245,0.85)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#111'; ctx.stroke();
      // bubbles
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let b = 0; b < 8; b++) {
        const bx = ((b * 137 + t * 0.3) % W);
        const by = H - (((b * 71 + t * (0.4 + b * 0.05)) % (H - sy + 20)));
        if (by > sy + 8) { ctx.beginPath(); ctx.arc(bx, by, 2 + (b % 3), 0, Math.PI * 2); ctx.fill(); }
      }
      if (running) raf = requestAnimationFrame(frame);
    };

    const start = () => { if (!running && !reduce) { running = true; raf = requestAnimationFrame(frame); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    resize();
    for (let i = 0; i < 18; i++) spawn(Math.random() * W, Math.random() * H * 0.5);
    frame();

    const toLocal = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: PointerEvent) => {
      const p = toLocal(e);
      pointer.x = p.x; pointer.y = p.y;
      if (pointer.down && t % 3 === 0) spawn(p.x, p.y, true);
    };
    const onDown = (e: PointerEvent) => {
      pointer.down = true;
      const p = toLocal(e);
      for (let i = 0; i < 8; i++) spawn(p.x, p.y, true);
      if (reduce) frame();
    };
    const onUp = () => { pointer.down = false; };
    const onLeave = () => { pointer.x = -999; pointer.y = -999; pointer.down = false; };

    const io = new IntersectionObserver(([en]) => (en.isIntersecting ? start() : stop()));
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    const ro = new ResizeObserver(() => { resize(); if (!running) frame(); });
    ro.observe(canvas);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop(); io.disconnect(); ro.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className={`water-hero ${className}`} aria-label="Interactive water drops falling into a sump. Move, click or drag to splash." role="img" />;
}
