import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  animate,
} from 'framer-motion';

/* React Bits-inspired primitives, tuned to SecureLoop's theme.
   All effects respect prefers-reduced-motion and disable mouse effects on touch. */

export const EASE = [0.22, 1, 0.36, 1] as const;

function isFinePointer() {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;
}

/* ---------- BlurText / SplitText (word-by-word blur reveal) ---------- */
export function BlurText({
  text,
  className = '',
  delay = 0,
  as: Tag = 'span',
}: {
  text: string;
  className?: string;
  delay?: number;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p';
}) {
  const reduce = useReducedMotion();
  const words = text.split(' ');
  const Comp: any = motion.create(Tag as any);
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.045, delayChildren: delay } } }}
      aria-label={text}
    >
      {words.map((w, i) => (
        <React.Fragment key={i}>
          <span className="inline-block overflow-hidden pb-[0.08em] -mb-[0.08em] align-bottom" aria-hidden="true">
            <motion.span
              className="inline-block will-change-transform"
              variants={{
                hidden: reduce ? { opacity: 0 } : { opacity: 0, y: '110%', filter: 'blur(6px)' },
                show: { opacity: 1, y: '0%', filter: 'blur(0px)', transition: { duration: 0.65, ease: EASE } },
              }}
            >
              {w}
            </motion.span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Comp>
  );
}

/* ---------- Gradient / Shiny text ---------- */
export function GradientText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`bg-clip-text text-transparent bg-[linear-gradient(100deg,#a5b4fc,#818cf8_35%,#34d399_80%)] bg-[length:200%_auto] animate-[gradient-pan_6s_linear_infinite] ${className}`}
    >
      {children}
    </span>
  );
}
export function ShinyText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`bg-clip-text text-transparent bg-[linear-gradient(110deg,#94a3b8_40%,#f8fafc_50%,#94a3b8_60%)] bg-[length:200%_100%] animate-[shiny_3.5s_linear_infinite] ${className}`}
    >
      {children}
    </span>
  );
}

/* ---------- DecryptedText (small labels only) ---------- */
const GLYPHS = '!<>-_\\/[]{}—=+*^?#ABCDEF0123456789';
export function DecryptedText({ text, className = '' }: { text: string; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [out, setOut] = useState(reduce ? text : '');
  useEffect(() => {
    if (!inView) return;
    if (reduce) { setOut(text); return; }
    let frame = 0;
    const id = window.setInterval(() => {
      frame += 1;
      const revealed = Math.floor(frame / 2);
      setOut(text.split('').map((c, i) => (c === ' ' || i < revealed ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''));
      if (revealed >= text.length) { setOut(text); window.clearInterval(id); }
    }, 24);
    return () => window.clearInterval(id);
  }, [inView, text, reduce]);
  return <span ref={ref} className={className}>{out || text}</span>;
}

/* ---------- Scroll reveal wrapper ---------- */
export function Reveal({
  children, className = '', delay = 0, y = 18,
}: { children: React.ReactNode; className?: string; delay?: number; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y, filter: reduce ? 'none' : 'blur(4px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: 0.55, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Magnetic wrapper (desktop, fine pointer only) ---------- */
export function Magnetic({ children, strength = 0.25, className = '' }: { children: React.ReactNode; strength?: number; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0); const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 180, damping: 16, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 180, damping: 16, mass: 0.4 });
  function onMove(e: React.MouseEvent) {
    if (reduce || !isFinePointer() || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  }
  return (
    <motion.div ref={ref} onMouseMove={onMove} onMouseLeave={() => { x.set(0); y.set(0); }}
      style={{ x: sx, y: sy }} className={`inline-block ${className}`}>
      {children}
    </motion.div>
  );
}

/* ---------- Spotlight + optional tilt card ---------- */
export function SpotlightCard({
  children, className = '', tilt = false, glow = 'rgba(129,140,248,0.14)',
}: { children: React.ReactNode; className?: string; tilt?: boolean; glow?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 20 });
  const ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 20 });
  function onMove(e: React.MouseEvent) {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    el.style.setProperty('--mx', `${px}px`);
    el.style.setProperty('--my', `${py}px`);
    if (tilt && !reduce && isFinePointer()) {
      ry.set(((px / r.width) - 0.5) * 7);
      rx.set(-((py / r.height) - 0.5) * 7);
    }
  }
  function onLeave() { rx.set(0); ry.set(0); }
  return (
    <motion.div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave}
      style={tilt ? { rotateX: rx, rotateY: ry, transformPerspective: 900 } : undefined}
      whileHover={{ y: reduce ? 0 : -3 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className={`group/spot relative overflow-hidden ${className}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100"
        style={{ background: `radial-gradient(420px circle at var(--mx,50%) var(--my,50%), ${glow}, transparent 65%)` }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100"
        style={{ background: 'radial-gradient(260px circle at var(--mx,50%) var(--my,50%), rgba(129,140,248,0.35), transparent 70%)', padding: 1, WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)', WebkitMaskComposite: 'xor', maskComposite: 'exclude' }} />
      <div className="relative h-full">{children}</div>
    </motion.div>
  );
}

/* ---------- CountUp ---------- */
export function CountUp({ value, suffix = '', prefix = '', decimals = 0, className = '' }: {
  value: number; suffix?: string; prefix?: string; decimals?: number; className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px' });
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduce) { setDisplay(value); return; }
    const controls = animate(0, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setDisplay(v) });
    return () => controls.stop();
  }, [inView, value, reduce]);
  return <span ref={ref} className={className}>{prefix}{display.toFixed(decimals)}{suffix}</span>;
}

/* ---------- TextType (typewriter) ---------- */
export function TextType({ phrases, className = '' }: { phrases: string[]; className?: string }) {
  const reduce = useReducedMotion();
  const [out, setOut] = useState(reduce ? phrases[0] : '');
  useEffect(() => {
    if (reduce) { setOut(phrases[0]); return; }
    let pi = 0, ci = 0, deleting = false, timer: number;
    const tick = () => {
      const word = phrases[pi];
      if (!deleting) {
        ci += 1; setOut(word.slice(0, ci));
        if (ci === word.length) { deleting = true; timer = window.setTimeout(tick, 1600); return; }
        timer = window.setTimeout(tick, 55);
      } else {
        ci -= 1; setOut(word.slice(0, Math.max(ci, 0)));
        if (ci === 0) { deleting = false; pi = (pi + 1) % phrases.length; timer = window.setTimeout(tick, 280); return; }
        timer = window.setTimeout(tick, 28);
      }
    };
    timer = window.setTimeout(tick, 400);
    return () => window.clearTimeout(timer);
  }, [phrases, reduce]);
  return (
    <span className={className} aria-label={phrases.join('. ')}>
      <span aria-hidden="true">{out}</span>
      <span aria-hidden="true" className="ml-0.5 inline-block w-[2px] h-[1em] align-[-0.12em] bg-emerald-400 motion-reduce:animate-none animate-pulse" />
    </span>
  );
}

/* ---------- Aurora / ambient background (CSS-only, GPU transforms) ---------- */
export function AuroraBackground() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="aurora-blob absolute -top-32 -left-24 w-[42rem] h-[42rem] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(79,70,229,0.28) 0%, rgba(79,70,229,0.11) 40%, transparent 70%)' }} />
      <div className="aurora-blob-b absolute top-10 right-[-6rem] w-[40rem] h-[40rem] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.16) 0%, rgba(16,185,129,0.06) 40%, transparent 70%)' }} />
      <div className="aurora-blob-c absolute bottom-[-10rem] left-1/3 w-[34rem] h-[34rem] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(14,165,233,0.12) 0%, rgba(14,165,233,0.05) 40%, transparent 70%)' }} />
      <div className="absolute inset-0 opacity-[0.13] [background-image:radial-gradient(rgba(148,163,184,0.5)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
    </div>
  );
}

/* ---------- Cursor-follow ambient glow (desktop only, spring-smoothed) ---------- */
export function CursorGlow() {
  const reduce = useReducedMotion();
  const x = useMotionValue(-600); const y = useMotionValue(-600);
  const sx = useSpring(x, { stiffness: 60, damping: 20 }); const sy = useSpring(y, { stiffness: 60, damping: 20 });
  useEffect(() => {
    if (reduce || !isFinePointer()) return;
    const move = (e: MouseEvent) => { x.set(e.clientX); y.set(e.clientY); };
    window.addEventListener('mousemove', move, { passive: true });
    return () => window.removeEventListener('mousemove', move);
  }, [reduce, x, y]);
  if (reduce) return null;
  return (
    <motion.div aria-hidden className="fixed top-0 left-0 z-0 pointer-events-none hidden md:block rounded-full"
      style={{
        x: sx, y: sy, width: 1040, height: 1040, marginLeft: -520, marginTop: -520,
        background: 'radial-gradient(closest-side, rgba(99,102,241,0.08), rgba(99,102,241,0.03) 45%, transparent 72%)',
        willChange: 'transform',
      }} />
  );
}

/* ---------- Click spark (lightweight, single burst) ---------- */
export function ClickSpark({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const [bursts, setBursts] = useState<Array<{ id: number; x: number; y: number }>>([]);
  if (reduce) return <span className={className}>{children}</span>;
  return (
    <span className={`relative inline-block ${className}`}
      onClick={(e) => {
        if (!isFinePointer()) return;
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const id = Date.now() + Math.random();
        setBursts((b) => [...b.slice(-2), { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
        window.setTimeout(() => setBursts((b) => b.filter((s) => s.id !== id)), 550);
      }}>
      {children}
      {bursts.map((b) => (
        <span key={b.id} aria-hidden className="pointer-events-none absolute z-10" style={{ left: b.x, top: b.y }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <motion.span key={i} className="absolute w-1 h-1 rounded-full bg-indigo-300"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: Math.cos((i / 8) * Math.PI * 2) * 26, y: Math.sin((i / 8) * Math.PI * 2) * 26, opacity: 0, scale: 0.4 }}
              transition={{ duration: 0.5, ease: 'easeOut' }} />
          ))}
        </span>
      ))}
    </span>
  );
}
