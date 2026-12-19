import { useReducedMotion } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import './OpeningScene.css';

export interface OpeningSceneProps {
  src: string;
  alt: string;
  label?: string;
  title: ReactNode;
  hint?: string;
  skipLabel?: string;
  onSkip?: () => void;
  className?: string;
  children?: ReactNode;
}

const SCROLL_DISTANCE = 0.9;
const MEDIA_ZOOM = 1.38;
const SMOOTHING = 0.1;
const OVERLAY_SCRIM = 0.96;

const clamp = (v: number, min = 0, max = 1) => (v < min ? min : v > max ? max : v);

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6));
  return t * t * (3 - 2 * t);
};

export default function OpeningScene({
  src,
  alt,
  label,
  title,
  hint,
  skipLabel = 'Skip intro',
  onSkip,
  className = '',
  children,
}: OpeningSceneProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLImageElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const applyProgress = useCallback((p: number) => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    const media = mediaRef.current;
    if (!stage || !frame || !media) return;

    const vw = stage.clientWidth || window.innerWidth;
    const vh = stage.clientHeight || window.innerHeight;
    const mobile = vw < 640;
    const aspectWidth = mobile ? 0.86 : vw < 1024 ? 0.68 : 0.58;
    const maxCardWidth = mobile ? vw - 32 : 880;
    const maxCardHeight = mobile ? Math.min(vh * 0.44, 430) : 520;
    const startWidth = (Math.min(vw * aspectWidth, maxCardWidth) / vw) * 100;
    const startHeight = (Math.min(vh * (mobile ? 0.44 : 0.54), maxCardHeight) / vh) * 100;
    const startRadius = mobile ? 22 : 30;

    const e = smoothstep(0, 1, p);
    const w = startWidth + (100 - startWidth) * e;
    const h = startHeight + (100 - startHeight) * e;
    const ix = Math.max(0, (100 - w) / 2);
    const iy = Math.max(0, (100 - h) / 2);
    const radius = startRadius * (1 - e);

    frame.style.clipPath = `inset(${iy.toFixed(3)}% ${ix.toFixed(3)}% ${iy.toFixed(3)}% ${ix.toFixed(3)}% round ${radius.toFixed(2)}px)`;
    media.style.transform = `scale(${(MEDIA_ZOOM + (1 - MEDIA_ZOOM) * e).toFixed(4)})`;

    if (veilRef.current) {
      const veilOut = smoothstep(0, 0.42, p);
      veilRef.current.style.opacity = (0.82 * (1 - veilOut)).toFixed(4);
    }

    if (scrimRef.current) {
      scrimRef.current.style.opacity = (OVERLAY_SCRIM * smoothstep(0.22, 0.9, p)).toFixed(4);
    }

    if (titleRef.current) {
      const out = smoothstep(0.28, 0.58, p);
      titleRef.current.style.opacity = (1 - out).toFixed(4);
      titleRef.current.style.transform = `translate3d(0, ${(-40 * out).toFixed(2)}px, 0) scale(${(1 + 0.045 * out).toFixed(4)})`;
    }

    if (hintRef.current) {
      const gone = smoothstep(0, 0.1, p);
      hintRef.current.style.opacity = (1 - gone).toFixed(4);
      hintRef.current.style.transform = `translate3d(0, ${(8 * gone).toFixed(2)}px, 0)`;
    }

    if (overlayRef.current) {
      const inn = smoothstep(0.64, 0.96, p);
      const active = inn > 0.02;
      overlayRef.current.style.opacity = inn.toFixed(4);
      overlayRef.current.style.transform = `translate3d(0, ${(26 * (1 - inn)).toFixed(2)}px, 0)`;
      overlayRef.current.style.pointerEvents = active ? 'auto' : 'none';
      overlayRef.current.style.visibility = active ? 'visible' : 'hidden';
    }
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    let raf = 0;
    let current = 0;
    let target = 0;
    let stageHeight = 0;
    let running = false;

    const measure = () => {
      stageHeight = stage.getBoundingClientRect().height || window.innerHeight;
    };

    const readProgress = () => {
      if (reduceMotion) return 1;
      if (stageHeight <= 0) return 0;
      const top = track.getBoundingClientRect().top;
      return clamp(-top / (stageHeight * SCROLL_DISTANCE));
    };

    const tick = () => {
      const k = SMOOTHING <= 0 ? 1 : 1 - Math.exp(-1 / (60 * SMOOTHING));
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.0005) {
        current = target;
        running = false;
      }
      applyProgress(current);
      raf = running ? requestAnimationFrame(tick) : 0;
    };

    const kick = () => {
      if (running) return;
      running = true;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      target = readProgress();
      if (reduceMotion || SMOOTHING <= 0) {
        current = target;
        applyProgress(current);
        return;
      }
      kick();
    };

    const onResize = () => {
      measure();
      target = readProgress();
      current = target;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        running = false;
      }
      applyProgress(current);
    };

    measure();
    target = readProgress();
    current = target;
    applyProgress(current);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    const observer = new ResizeObserver(onResize);
    observer.observe(stage);
    observer.observe(track);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      observer.disconnect();
    };
  }, [applyProgress, reduceMotion]);

  return (
    <section
      ref={rootRef}
      aria-label="SecureLoop opening scene"
      className={`opening ${reduceMotion ? 'opening--reduced' : ''} ${className}`.trim()}
    >
      <div ref={trackRef} className="opening__track">
        <div ref={stageRef} className="opening__stage">
          <div aria-hidden className="opening__ambient" />

          <div ref={frameRef} className="opening__frame">
            <img ref={mediaRef} className="opening__media" src={src} alt={alt} loading="eager" decoding="async" draggable={false} />
            <div ref={veilRef} className="opening__veil" aria-hidden />
            <div className="opening__scan" aria-hidden />
            <div ref={scrimRef} className="opening__scrim" aria-hidden />

            {children ? (
              <div ref={overlayRef} className="opening__overlay">
                {children}
              </div>
            ) : null}
          </div>

          <div ref={titleRef} className="opening__title">
            {label ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/45 px-3.5 py-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.22em] text-indigo-100/90 backdrop-blur-md">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
                </span>
                {label}
              </div>
            ) : null}
            <div className="opening__title-text">{title}</div>
          </div>

          {hint ? (
            <div ref={hintRef} className="opening__hint">
              <span>{hint}</span>
              <span className="opening__hint-track" aria-hidden />
            </div>
          ) : null}

          {onSkip && !reduceMotion ? (
            <button
              type="button"
              onClick={onSkip}
              className="opening__skip absolute bottom-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-950/55 px-3.5 py-2 text-[11px] font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-white/25 hover:text-white sm:bottom-6 sm:right-7"
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden />
              {skipLabel}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
