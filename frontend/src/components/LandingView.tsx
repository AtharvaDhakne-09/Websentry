import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, Box, CheckCircle2, ChevronLeft, ChevronRight, Clock, GitBranch,
  GitCompare, Lock, Play, Radar, RotateCcw, ScanSearch, Shield, ShieldAlert, Sparkles,
  Wrench, Workflow, X,
} from 'lucide-react';
import type { DashboardData, Scan } from '../types';
import {
  AuroraBackground, BlurText, ClickSpark, CountUp, DecryptedText, EASE, GradientText,
  Magnetic, Reveal, SpotlightCard, TextType,
} from './motion';

export type ConsoleTab = 'dashboard' | 'new-scan' | 'results' | 'chains' | 'patches' | 'verifications' | 'audit' | 'targets';

interface Props {
  dashboard: DashboardData | null;
  recentScans: Scan[];
  busy: boolean;
  onRunDemo: (targetKey?: string) => void;
  onOpenConsole: (tab?: ConsoleTab) => void;
}

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'features', label: 'Features' },
  { id: 'showcase', label: 'Showcase' },
  { id: 'how', label: 'How it works' },
  { id: 'interactive', label: 'Live Loop' },
  { id: 'metrics', label: 'Metrics' },
];

const MARQUEE_A = ['SQL Injection', 'XSS', 'Command Injection', 'Path Traversal', 'Insecure Deserialization', 'Hardcoded Secrets', 'IDOR', 'JS Bundle Leakage', 'IMDS / Cloud Metadata', 'CORS Misconfiguration'];
const MARQUEE_B = ['Detect', 'Correlate Attack Chains', 'Dual-Validate Patches', 'Attack Replay', 'Functional Tests', 'Regression Scan', 'Git Snapshot Rollback', 'SHA-256 Verified', 'Sandbox Isolated', 'Audit Trail'];

export function LandingView({ dashboard, busy, onRunDemo, onOpenConsole }: Props) {
  return (
    <div className="relative min-h-screen bg-slatebg text-slate-100 overflow-x-clip">
      <PillNav onOpenConsole={onOpenConsole} />
      <main>
        <Hero dashboard={dashboard} busy={busy} onRunDemo={onRunDemo} onOpenConsole={onOpenConsole} />
        <Marquee />
        <BentoGrid />
        <Showcase dashboard={dashboard} />
        <HowItWorks />
        <InteractiveShowcase dashboard={dashboard} />
        <Metrics dashboard={dashboard} />
        <FinalCTA busy={busy} onRunDemo={onRunDemo} />
      </main>
      <PremiumFooter onOpenConsole={onOpenConsole} />
    </div>
  );
}

/* ================= Floating Pill Nav ================= */
function PillNav({ onOpenConsole }: { onOpenConsole: (t?: ConsoleTab) => void }) {
  const [active, setActive] = useState('overview');
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: '-35% 0px -55% 0px' },
    );
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) obs.observe(el); });
    return () => { window.removeEventListener('scroll', onScroll); obs.disconnect(); };
  }, []);

  const go = (id: string) => {
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <motion.header
      initial={{ y: reduce ? 0 : -70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease: EASE, delay: 0.15 }}
      className="fixed top-3 sm:top-5 inset-x-0 z-50 flex justify-center px-3 pointer-events-none">
      <div className={`pointer-events-auto w-full max-w-3xl rounded-full border backdrop-blur-xl transition-all duration-500 ${
        scrolled ? 'bg-slate-950/75 border-slate-700/70 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.9)]' : 'bg-slate-950/35 border-slate-700/40'}`}>
        <div className="flex items-center gap-1.5 pl-4 pr-2 py-2">
          <a href="#overview" onClick={(e) => { e.preventDefault(); go('overview'); }} className="flex items-center gap-2 mr-1 shrink-0" aria-label="SecureLoop home">
            <motion.span whileHover={reduce ? undefined : { rotate: 8, scale: 1.1 }} className="p-1.5 rounded-lg bg-indigo-600/25 border border-indigo-500/40">
              <Shield className="w-4 h-4 text-indigo-300" />
            </motion.span>
            <span className="font-bold tracking-tight text-white text-sm hidden xs:inline sm:inline">Secure<span className="text-indigo-300">Loop</span></span>
          </a>

          <nav aria-label="Sections" className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
            {SECTIONS.map((s) => (
              <button key={s.id} onClick={() => go(s.id)} aria-current={active === s.id ? 'true' : undefined}
                className={`relative px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${active === s.id ? 'text-white' : 'text-slate-400 hover:text-white'}`}>
                {active === s.id && (
                  <motion.span layoutId="pill-active" transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-indigo-600/35 border border-indigo-400/40" />
                )}
                <span className="relative">{s.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex-1 md:hidden" />
          <Magnetic strength={0.18} className="hidden sm:inline-block">
            <button onClick={() => onOpenConsole('dashboard')}
              className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors shadow-[0_8px_24px_-8px_rgba(16,185,129,0.8)]">
              Open Console <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </Magnetic>
          <button className="md:hidden p-2 rounded-full text-slate-300 hover:bg-slate-800/70 transition-colors" onClick={() => setOpen((v) => !v)}
            aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X className="w-5 h-5" /> : <span className="block w-5 space-y-1.5"><span className="block h-0.5 bg-current rounded" /><span className="block h-0.5 bg-current rounded w-3.5 ml-auto" /></span>}
          </button>
        </div>

        <AnimatePresence>
          {open && (
            <motion.nav aria-label="Mobile sections" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }} className="md:hidden overflow-hidden">
              <div className="px-4 pb-4 pt-1 grid grid-cols-2 gap-1.5">
                {SECTIONS.map((s, i) => (
                  <motion.button key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                    onClick={() => go(s.id)}
                    className={`text-left px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors ${active === s.id ? 'bg-indigo-600/25 border-indigo-500/40 text-white' : 'border-slate-800 bg-slate-900/60 text-slate-300'}`}>
                    {s.label}
                  </motion.button>
                ))}
                <button onClick={() => onOpenConsole('dashboard')} className="col-span-2 mt-1 px-3 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold">
                  Open Console
                </button>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  );
}

/* ================= Hero ================= */
function Hero({ dashboard, busy, onRunDemo, onOpenConsole }: Omit<Props, 'recentScans'>) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const yVisual = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 70]);
  const opacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);

  const mx = useRef(0); const my = useRef(0);
  const [glow, setGlow] = useState({ x: 50, y: 30 });
  const onMouse = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.current = (e.clientX - r.left) / r.width; my.current = (e.clientY - r.top) / r.height;
    setGlow({ x: mx.current * 100, y: my.current * 100 });
  };

  return (
    <section id="overview" ref={ref} onMouseMove={onMouse} className="relative scroll-mt-24 overflow-hidden">
      <div aria-hidden className="absolute inset-0 transition-[background] duration-300"
        style={{ background: `radial-gradient(720px circle at ${glow.x}% ${glow.y}%, rgba(99,102,241,0.13), transparent 60%)` }} />
      <AuroraBackground />
      <motion.div style={{ opacity }} className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-36 sm:pt-44 pb-20 grid lg:grid-cols-2 gap-14 items-center">
        <div>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.25 }}
            className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-indigo-200 bg-indigo-500/10 border border-indigo-500/30 rounded-full px-3.5 py-1.5 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />
            <DecryptedText text="Closed-loop auto-repair platform" />
          </motion.div>

          <BlurText as="h1" text="Vulnerabilities detected, patched and verified — automatically." delay={0.35}
            className="text-4xl sm:text-5xl xl:text-[3.6rem] font-extrabold leading-[1.04] tracking-tight text-white" />

          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.6 }} className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
            SecureLoop scans web apps, links findings into attack chains, synthesizes code-level patches — then{' '}
            <GradientText className="font-semibold">proves the fix live</GradientText> in a sandbox, or rolls it back with Git.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, duration: 0.55, ease: EASE }} className="mt-4 h-7 text-sm sm:text-base font-mono text-emerald-300">
            <TextType phrases={['Detect across JS · API · infra', 'Suppress LLM hallucination', 'Verify by attack replay', 'Roll back on failure — SHA-256 proven']} />
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.55, ease: EASE }} className="mt-8 flex flex-wrap items-center gap-3.5">
            <Magnetic>
              <ClickSpark>
                <motion.button onClick={() => onRunDemo('vuln-php')} disabled={busy} whileTap={{ scale: 0.97 }}
                  className="group inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm shadow-[0_16px_40px_-12px_rgba(16,185,129,0.7)] transition-colors">
                  <Play className="w-4 h-4 transition-transform group-hover:scale-125" />
                  {busy ? 'Running demo loop…' : 'Run Demo Scan'}
                </motion.button>
              </ClickSpark>
            </Magnetic>
            <Magnetic>
              <button onClick={() => document.getElementById('how')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })}
                className="group inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-slate-800/70 backdrop-blur border border-slate-600 hover:border-indigo-400/60 text-white font-semibold text-sm transition-colors">
                Explore the loop <ArrowRight className="w-4 h-4 text-indigo-300 transition-transform group-hover:translate-x-1" />
              </button>
            </Magnetic>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.45, duration: 0.6 }}
            className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <HeroStat value={dashboard?.total_scans ?? 0} label="Scans run" />
            <HeroStat value={dashboard?.verified_repairs ?? 0} label="Repairs verified" />
            <HeroStat value={dashboard?.repair_success_rate ?? 0} suffix="%" label="Success rate" />
          </motion.div>
        </div>

        <motion.div style={{ y: yVisual }} initial={{ opacity: 0, y: reduce ? 0 : 40, rotateY: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0, rotateY: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.7 }} className="relative [perspective:1200px]">
          <PipelineVisual />
          <FloatChip className="-left-3 sm:-left-8 top-8" delay={0} icon={<CheckCircle2 className="w-4 h-4 text-emerald-300" />} label="Verified" sub="attack replay passed" />
          <FloatChip className="-right-2 sm:-right-5 bottom-24" delay={1.4} icon={<RotateCcw className="w-4 h-4 text-rose-300" />} label="Auto rollback" sub="git snapshot restored" />
          <FloatChip className="left-6 -bottom-4" delay={2.6} icon={<Lock className="w-4 h-4 text-indigo-300" />} label="SHA-256 matched" sub="tree hash verified" />
        </motion.div>
      </motion.div>

      <motion.a href="#features" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }}
        aria-label="Scroll to features"
        animate={reduce ? undefined : { y: [0, 7, 0] }} transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
        className="relative mx-auto mb-10 hidden sm:flex w-max flex-col items-center gap-1.5 text-slate-500 hover:text-indigo-300 transition-colors">
        <span className="text-[10px] font-mono tracking-[0.3em]">SCROLL</span>
        <span className="block w-px h-9 bg-gradient-to-b from-indigo-400/80 to-transparent" />
      </motion.a>
    </section>
  );
}

function HeroStat({ value, suffix = '', label }: { value: number; suffix?: string; label: string }) {
  return (
    <div>
      <div className="text-xl font-bold text-white tabular-nums"><CountUp value={value} suffix={suffix} /></div>
      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">{label}</div>
    </div>
  );
}

function FloatChip({ className, icon, label, sub, delay }: { className: string; icon: React.ReactNode; label: string; sub: string; delay: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div aria-hidden animate={reduce ? undefined : { y: [0, -9, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay }}
      className={`glass-panel absolute z-10 rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xl ${className}`}>
      {icon}
      <span><span className="block text-xs font-semibold text-white leading-tight">{label}</span><span className="block text-[10px] text-slate-400">{sub}</span></span>
    </motion.div>
  );
}

const PIPELINE = [
  { icon: <Radar className="w-4 h-4" />, label: 'Scan JS bundle · API · infra', state: 'done' },
  { icon: <Workflow className="w-4 h-4" />, label: 'Build cross-stack attack chain', state: 'done' },
  { icon: <Wrench className="w-4 h-4" />, label: 'Synthesize patch · dual-validate', state: 'active' },
  { icon: <ScanSearch className="w-4 h-4" />, label: 'Replay attack + run test suite', state: 'pending' },
  { icon: <GitBranch className="w-4 h-4" />, label: 'Verify — or roll back via Git', state: 'pending' },
] as const;

function PipelineVisual() {
  return (
    <div className="hero-frame relative rounded-3xl p-5 sm:p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)]">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" /><span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" /><span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
        </div>
        <span className="font-mono text-[11px] text-slate-400">secureloop · sandbox</span>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">LIVE LOOP</span>
      </div>
      <ul className="space-y-2.5">
        {PIPELINE.map((s, i) => (
          <motion.li key={s.label} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 + i * 0.16, duration: 0.5, ease: EASE }}
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm ${s.state === 'active' ? 'border-indigo-500/50 bg-indigo-500/10 text-white' : s.state === 'done' ? 'border-slate-700/70 bg-slate-900/60 text-slate-200' : 'border-slate-800 bg-slate-950/50 text-slate-400'}`}>
            <span className={s.state === 'done' ? 'text-emerald-300' : s.state === 'active' ? 'text-indigo-300' : 'text-slate-500'}>{s.icon}</span>
            <span className="flex-1">{s.label}</span>
            {s.state === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            {s.state === 'active' && <span className="relative flex h-2 w-2"><span className="animate-ping absolute h-full w-full rounded-full bg-indigo-400 opacity-60 motion-reduce:animate-none" /><span className="relative rounded-full h-2 w-2 bg-indigo-300" /></span>}
          </motion.li>
        ))}
      </ul>
      <div className="mt-5">
        <div className="flex justify-between text-[11px] font-mono text-slate-500 mb-1.5"><span>repair verification</span><span className="text-indigo-300">replay · tests · regression</span></div>
        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <motion.div initial={{ width: '8%' }} animate={{ width: '62%' }} transition={{ delay: 1.9, duration: 1.4, ease: EASE }} className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400" />
        </div>
      </div>
    </div>
  );
}

/* ================= Marquee ================= */
function MarqueeRow({ items, reverse = false }: { items: string[]; reverse?: boolean }) {
  const doubled = [...items, ...items];
  return (
    <div className="marquee-wrap relative overflow-hidden py-2 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <div className={`flex w-max items-center gap-8 pr-8 ${reverse ? 'marquee-track-rev' : 'marquee-track'}`} aria-hidden={reverse ? undefined : undefined}>
        {doubled.map((item, i) => (
          <span key={i} aria-hidden={i >= items.length} className="flex items-center gap-8 whitespace-nowrap text-sm font-mono uppercase tracking-[0.18em] text-slate-500">
            {item}<Sparkles className="w-3.5 h-3.5 text-indigo-500/70 shrink-0" />
          </span>
        ))}
      </div>
    </div>
  );
}
function Marquee() {
  return (
    <section aria-label="Capabilities" className="relative border-y border-slate-800/80 bg-slate-950/40 py-4">
      <MarqueeRow items={MARQUEE_A} />
      <MarqueeRow items={MARQUEE_B} reverse />
    </section>
  );
}

/* ================= Bento ================= */
const BENTO = [
  { span: 'md:col-span-2', icon: <Workflow className="w-6 h-6 text-purple-300" />, title: 'Cross-Stack Attack Chains', desc: 'Findings from the frontend JS bundle, backend APIs and cloud/infra config are correlated into one interactive attack graph — with a root-link remediation plan, not isolated alerts.', tag: 'frontend_js → backend_api → cloud_infra' },
  { span: '', icon: <ShieldAlert className="w-6 h-6 text-rose-300" />, title: '7 CWE Classes, Real Targets', desc: 'SQLi, XSS, command injection, path traversal, insecure deserialization, hardcoded secrets, IDOR — against real PHP and Node.js apps with real SQLite data.', tag: 'ShopSecure · NodePulse' },
  { span: '', icon: <GitCompare className="w-6 h-6 text-indigo-300" />, title: '4-Stage Hallucination Suppression', desc: 'Syntax check, static security analysis, executed counterexample tests, differential corpus checks — retrying with failure feedback until a patch passes.', tag: 'php -l · semgrep · live exec' },
  { span: '', icon: <ScanSearch className="w-6 h-6 text-sky-300" />, title: 'Repair-Effect Verification', desc: 'The exact original payload is replayed, the target functional test suite runs, then a regression scan — three live proofs, not a diff and a hope.', tag: 'replay + tests + regression' },
  { span: 'md:col-span-2', icon: <RotateCcw className="w-6 h-6 text-emerald-300" />, title: 'Automatic Git Rollback', desc: 'Failed verification restores the pre-patch snapshot automatically. SHA-256 tree hashes prove the exact bytes came back — every attempt is written to the audit trail.', tag: 'snapshot · commit · SHA-256 exact match' },
];

function BentoGrid() {
  return (
    <section id="features" className="relative scroll-mt-28 max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
      <SectionHeading eyebrow="Capabilities" title="One loop. Detect to verified fix." sub="Every capability below ships in this codebase and runs against the bundled vulnerable targets." />
      <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} variants={{ show: { transition: { staggerChildren: 0.09 } } }}
        className="grid md:grid-cols-3 gap-4 sm:gap-5">
        {BENTO.map((c) => (
          <motion.div key={c.title} variants={{ hidden: { opacity: 0, y: 22, filter: 'blur(5px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55, ease: EASE } } }} className={c.span}>
            <SpotlightCard tilt className="h-full glass-panel rounded-3xl p-6 sm:p-7 hover:border-indigo-500/40 transition-colors">
              <motion.div animate={{ y: [0, -5, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} className="w-max p-3 rounded-2xl bg-slate-900/80 border border-slate-700/70 mb-5">
                {c.icon}
              </motion.div>
              <h3 className="text-lg font-bold text-white tracking-tight">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.desc}</p>
              <div className="mt-5 inline-block font-mono text-[11px] px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-indigo-300">{c.tag}</div>
            </SpotlightCard>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="max-w-2xl mb-12 sm:mb-16">
      <Reveal><div className="text-[11px] font-mono font-semibold uppercase tracking-[0.22em] text-indigo-300 mb-3"><DecryptedText text={eyebrow} /></div></Reveal>
      <BlurText as="h2" text={title} className="text-3xl sm:text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.08]" />
      {sub && <Reveal delay={0.15}><p className="mt-4 text-base text-slate-400 leading-relaxed">{sub}</p></Reveal>}
    </div>
  );
}

/* ================= Showcase (real console, live data) ================= */
function Showcase({ dashboard }: { dashboard: DashboardData | null }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 36, reduce ? 0 : -36]);
  const sev = dashboard?.severity_counts || { critical: 0, high: 0, medium: 0, low: 0 };
  const maxSev = Math.max(1, sev.critical, sev.high, sev.medium, sev.low);
  const bars = [
    { label: 'Critical', v: sev.critical, cls: 'bg-rose-500' },
    { label: 'High', v: sev.high, cls: 'bg-orange-400' },
    { label: 'Medium', v: sev.medium, cls: 'bg-amber-400' },
    { label: 'Low', v: sev.low, cls: 'bg-sky-400' },
  ];

  return (
    <section id="showcase" className="relative scroll-mt-28 py-24 sm:py-32 overflow-hidden">
      <AuroraBackground />
      <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
        <SectionHeading eyebrow="The console" title="The actual SecureLoop interface." sub="This is the real dashboard — fed live from the running backend, not a screenshot. Run a demo scan and these numbers move." />
        <div ref={ref} className="relative [perspective:1400px]">
          <motion.div style={{ y }} initial={{ opacity: 0, rotateX: reduce ? 0 : 10 }} whileInView={{ opacity: 1, rotateX: 0 }} viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.9, ease: EASE }}>
            <SpotlightCard tilt={false} className="hero-frame rounded-3xl overflow-hidden shadow-[0_50px_120px_-40px_rgba(0,0,0,0.95)]">
              <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-800 bg-slate-950/70">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" /><span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" /><span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-3 font-mono text-xs text-slate-400">localhost:3000 — SecureLoop console</span>
                <span className="ml-auto hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-2 py-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" /> API CONNECTED
                </span>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 sm:gap-5 p-5 sm:p-7 bg-slate-950/60">
                <ShowKpi label="Total scans" value={dashboard?.total_scans ?? 0} />
                <ShowKpi label="Findings" value={dashboard?.total_findings ?? 0} sub={`Crit ${sev.critical} · High ${sev.high}`} />
                <ShowKpi label="Repair success" value={dashboard?.repair_success_rate ?? 0} suffix="%" sub={`${dashboard?.verified_repairs ?? 0} verified · ${dashboard?.rolled_back_repairs ?? 0} rolled back`} />
                <div className="sm:col-span-2 glass-panel rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-400 mb-4">Findings by severity — live from API</div>
                  <div className="space-y-3">
                    {bars.map((b, i) => (
                      <div key={b.label} className="flex items-center gap-3 text-xs">
                        <span className="w-14 text-slate-400">{b.label}</span>
                        <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                          <motion.div initial={{ width: 0 }} whileInView={{ width: `${(b.v / maxSev) * 100}%` }} viewport={{ once: true }}
                            transition={{ duration: 1, delay: 0.2 + i * 0.12, ease: EASE }} className={`h-full rounded-full ${b.cls}`} />
                        </div>
                        <span className="w-8 text-right font-mono text-slate-300 tabular-nums">{b.v}</span>
                      </div>
                    ))}
                  </div>
                  {(dashboard?.total_findings ?? 0) === 0 && <p className="mt-4 text-[11px] font-mono text-slate-500">No scans yet — run the demo to populate this chart with real findings.</p>}
                </div>
                <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-400">Avg verification</div>
                    <div className="mt-1 text-2xl font-bold text-white tabular-nums"><CountUp value={dashboard?.avg_verification_ms ?? 0} suffix=" ms" /></div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 leading-relaxed">replay + functional tests + regression scan inside the sandbox</div>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>
          <FloatChip className="right-4 -top-5 hidden sm:flex" delay={0.8} icon={<GitBranch className="w-4 h-4 text-purple-300" />} label={`${dashboard?.total_chains ?? 0} attack chains`} sub="cross-stack correlation" />
        </div>
      </div>
    </section>
  );
}

function ShowKpi({ label, value, suffix = '', sub }: { label: string; value: number; suffix?: string; sub?: string }) {
  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="text-xs font-medium text-slate-400">{label}</div>
      <div className="mt-1.5 text-3xl font-extrabold text-white tabular-nums"><CountUp value={value} suffix={suffix} /></div>
      {sub && <div className="mt-1 text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
}

/* ================= How it works ================= */
const STEPS = [
  { icon: <Radar className="w-5 h-5" />, title: 'Detect across every layer', desc: 'SAST/Semgrep on source, JS-bundle secret extraction in the browser code, and rate-limited DAST probes against live endpoints and infra config.' },
  { icon: <Workflow className="w-5 h-5" />, title: 'Correlate into attack chains', desc: 'Findings are linked frontend_js → backend_api → cloud_infra into attack paths with a root-link remediation plan shown as an interactive graph.' },
  { icon: <Wrench className="w-5 h-5" />, title: 'Generate, then dual-validate', desc: 'Unified-diff patches (LLM or deterministic templates) must pass syntax checks, static security analysis and executed counterexamples before they may proceed.' },
  { icon: <ScanSearch className="w-5 h-5" />, title: 'Apply in sandbox. Prove it live.', desc: 'In an isolated, git-snapshotted copy: replay the exact attack payload, run the target functional test suite, then re-scan for regressions.' },
  { icon: <RotateCcw className="w-5 h-5" />, title: 'Verified — or rolled back', desc: 'Pass and the repair is marked Verified. Fail and Git restores the snapshot, with SHA-256 tree hashes proving byte-exact restoration in the audit trail.' },
];

function HowItWorks() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 55%'] });
  return (
    <section id="how" className="relative scroll-mt-28 max-w-5xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
      <SectionHeading eyebrow="How it works" title="From first probe to proven fix." sub="A closed loop with a hard gate at every stage — nothing reaches your codebase unverified." />
      <div ref={ref} className="relative pl-10 sm:pl-14">
        <div aria-hidden className="absolute left-[15px] sm:left-[23px] top-2 bottom-2 w-px bg-slate-800" />
        <motion.div aria-hidden style={{ scaleY: reduce ? 1 : scrollYProgress }} initial={{ scaleY: 0 }}
          className="absolute left-[15px] sm:left-[23px] top-2 bottom-2 w-px origin-top bg-gradient-to-b from-indigo-400 via-sky-400 to-emerald-400" />
        <ol className="space-y-8 sm:space-y-10">
          {STEPS.map((s, i) => (
            <motion.li key={s.title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.55, ease: EASE }}
              className="relative">
              <motion.span whileHover={reduce ? undefined : { scale: 1.12, rotate: 4 }}
                className="absolute -left-10 sm:-left-14 top-0 flex h-8 w-8 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-slate-900 border border-indigo-500/40 text-indigo-300 shadow-[0_0_24px_rgba(99,102,241,0.25)] z-10">
                {s.icon}
              </motion.span>
              <SpotlightCard className="glass-panel rounded-2xl p-5 sm:p-6 hover:border-indigo-500/35 transition-colors">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm text-indigo-300 tabular-nums"><CountUp value={i + 1} prefix="0" /></span>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">{s.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-400 max-w-2xl">{s.desc}</p>
              </SpotlightCard>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ================= Interactive CardSwap + AnimatedList ================= */
const LOOP_CARDS = [
  { icon: <Radar className="w-6 h-6 text-indigo-300" />, title: 'Detect', body: 'Semgrep SAST, JS bundle analysis and live DAST probes sweep frontend, backend and infra in one pass.', meta: 'WebSocket progress, streamed live' },
  { icon: <Workflow className="w-6 h-6 text-purple-300" />, title: 'Correlate', body: 'Isolated findings become attack chains across the stack — see exactly which leak enables which breach.', meta: 'Interactive React Flow graph' },
  { icon: <Wrench className="w-6 h-6 text-sky-300" />, title: 'Patch', body: 'Unified diffs are synthesized, then forced through 4-stage dual validation until they hold up.', meta: 'Syntax · static · counterexample · corpus' },
  { icon: <CheckCircle2 className="w-6 h-6 text-emerald-300" />, title: 'Verify', body: 'Attack replay, the real functional test suite and a regression scan run against the patched sandbox app.', meta: '3-part live verification' },
  { icon: <RotateCcw className="w-6 h-6 text-rose-300" />, title: 'Roll Back', body: 'Any failure restores the Git snapshot instantly — SHA-256 proves the tree is byte-identical to before.', meta: 'Automatic · audited · exact' },
];

const LIST_ITEMS = [
  { icon: <Box className="w-4 h-4 text-indigo-300" />, text: 'Bundled targets: ShopSecure (PHP 8.2) & NodePulse (Express)' },
  { icon: <GitCompare className="w-4 h-4 text-sky-300" />, text: 'Monaco diff editor for patch review & blast-radius inspection' },
  { icon: <Clock className="w-4 h-4 text-amber-300" />, text: 'Verification timeline for every state transition, timed end-to-end' },
  { icon: <Shield className="w-4 h-4 text-emerald-300" />, text: 'Full audit trail: LLM calls, retries, validation and rollbacks' },
];

function InteractiveShowcase({ dashboard }: { dashboard: DashboardData | null }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = LOOP_CARDS.length;

  useEffect(() => {
    if (reduce || paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % n), 4200);
    return () => window.clearInterval(id);
  }, [reduce, paused, n]);

  const offsetFor = (i: number) => {
    let d = i - index;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };

  return (
    <section id="interactive" className="relative scroll-mt-28 py-24 sm:py-32 overflow-hidden">
      <AuroraBackground />
      <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
        <SectionHeading eyebrow="Interactive" title="Step through the loop." sub="The same five stages the console executes on every scan. Use the controls — or let it play." />
        <div className="grid lg:grid-cols-5 gap-10 items-center">
          <div className="lg:col-span-3" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
            <div className="relative h-[300px] sm:h-[320px]" role="region" aria-label="Closed-loop stages carousel" aria-roledescription="carousel">
              {LOOP_CARDS.map((c, i) => {
                const d = offsetFor(i);
                const active = d === 0;
                return (
                  <motion.article key={c.title} aria-hidden={!active}
                    animate={reduce ? { opacity: active ? 1 : 0 } : {
                      x: d * 26, y: Math.abs(d) * -14, rotate: d * 3.5, scale: 1 - Math.abs(d) * 0.07,
                      opacity: Math.abs(d) > 2 ? 0 : 1 - Math.abs(d) * 0.35, zIndex: 10 - Math.abs(d),
                    }}
                    transition={{ type: 'spring', stiffness: 170, damping: 24 }}
                    className="absolute inset-x-0 top-6 sm:top-8 mx-auto w-full max-w-xl glass-panel rounded-3xl p-7 sm:p-8" style={{ pointerEvents: active ? 'auto' : 'none' }}>
                    <div className="flex items-center justify-between">
                      <span className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/70">{c.icon}</span>
                      <span className="font-mono text-xs text-slate-500">{String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</span>
                    </div>
                    <h3 className="mt-5 text-2xl font-extrabold text-white tracking-tight">{c.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{c.body}</p>
                    <div className="mt-5 font-mono text-[11px] text-indigo-300">{c.meta}</div>
                  </motion.article>
                );
              })}
            </div>
            <div className="flex items-center justify-center gap-3 mt-2">
              <button onClick={() => setIndex((i) => (i - 1 + n) % n)} aria-label="Previous stage"
                className="p-2.5 rounded-full border border-slate-700 bg-slate-900/70 text-slate-300 hover:text-white hover:border-indigo-400/60 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex gap-1.5" role="tablist" aria-label="Loop stages">
                {LOOP_CARDS.map((c, i) => (
                  <button key={c.title} role="tab" aria-selected={index === i} aria-label={c.title} onClick={() => setIndex(i)}
                    className={`h-2 rounded-full transition-all duration-400 ${index === i ? 'w-7 bg-indigo-400' : 'w-2 bg-slate-700 hover:bg-slate-500'}`} />
                ))}
              </div>
              <button onClick={() => setIndex((i) => (i + 1) % n)} aria-label="Next stage"
                className="p-2.5 rounded-full border border-slate-700 bg-slate-900/70 text-slate-300 hover:text-white hover:border-indigo-400/60 transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-center text-[11px] font-mono text-slate-500" aria-live="polite">
              Stage {index + 1} of {n}: {LOOP_CARDS[index].title}
            </p>
          </div>

          <div className="lg:col-span-2">
            <Reveal>
              <h3 className="text-lg font-bold text-white tracking-tight mb-4">Inside the console</h3>
            </Reveal>
            <ul className="space-y-2.5">
              {LIST_ITEMS.map((item, i) => (
                <motion.li key={item.text} initial={{ opacity: 0, x: 28 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-40px' }}
                  transition={{ delay: i * 0.09, duration: 0.5, ease: EASE }} whileHover={reduce ? undefined : { x: 6 }}
                  className="glass-panel rounded-2xl px-4 py-4 flex items-start gap-3 cursor-default">
                  <span className="mt-0.5 shrink-0">{item.icon}</span>
                  <span className="text-sm text-slate-300 leading-relaxed">{item.text}</span>
                </motion.li>
              ))}
            </ul>
            <Reveal delay={0.2}>
              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-4">
                <span className="relative flex h-2.5 w-2.5 shrink-0"><span className="animate-ping absolute h-full w-full rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" /><span className="relative rounded-full h-2.5 w-2.5 bg-emerald-300" /></span>
                <p className="text-xs text-slate-300">
                  <span className="font-semibold text-white">Live backend:</span> {dashboard?.total_scans ?? 0} scans · {dashboard?.total_findings ?? 0} findings · {dashboard?.verified_repairs ?? 0} verified repairs recorded so far.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================= Live metrics (real API data only) ================= */
function Metrics({ dashboard }: { dashboard: DashboardData | null }) {
  const sev = dashboard?.severity_counts || { critical: 0, high: 0, medium: 0, low: 0 };
  const stats = [
    { label: 'Scans executed', value: dashboard?.total_scans ?? 0 },
    { label: 'Findings detected', value: dashboard?.total_findings ?? 0 },
    { label: 'Attack chains built', value: dashboard?.total_chains ?? 0 },
    { label: 'Repairs verified', value: dashboard?.verified_repairs ?? 0 },
    { label: 'Rollbacks executed', value: dashboard?.rolled_back_repairs ?? 0 },
    { label: 'Critical findings', value: sev.critical },
  ];
  return (
    <section id="metrics" className="relative scroll-mt-28 max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
      <SectionHeading eyebrow="Live metrics" title="Numbers from the running system." sub="No testimonials, no invented logos — these counters read directly from the SecureLoop backend API on this page load." />
      <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} variants={{ show: { transition: { staggerChildren: 0.08 } } }}
        className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {stats.map((s) => (
          <motion.div key={s.label} variants={{ hidden: { opacity: 0, y: 18, filter: 'blur(4px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.5, ease: EASE } } }}>
            <SpotlightCard className="glass-panel rounded-3xl p-6 text-center hover:border-indigo-500/35 transition-colors">
              <div className="text-4xl sm:text-5xl font-extrabold text-white tabular-nums tracking-tight"><CountUp value={s.value} /></div>
              <div className="mt-2 text-[11px] font-mono uppercase tracking-[0.18em] text-slate-500">{s.label}</div>
            </SpotlightCard>
          </motion.div>
        ))}
      </motion.div>
      <Reveal delay={0.1}>
        <p className="mt-6 text-center text-xs font-mono text-slate-500">
          Avg verification <span className="text-slate-300">{dashboard?.avg_verification_ms ?? 0} ms</span> · repair success rate{' '}
          <span className="text-emerald-300">{dashboard?.repair_success_rate ?? 0}%</span> — updates as scans complete in the console.
        </p>
      </Reveal>
    </section>
  );
}

/* ================= Final CTA ================= */
function FinalCTA({ busy, onRunDemo }: { busy: boolean; onRunDemo: (k?: string) => void }) {
  return (
    <section className="relative overflow-hidden py-28 sm:py-36">
      <AuroraBackground />
      <div className="relative max-w-4xl mx-auto px-5 sm:px-8 text-center">
        <Reveal>
          <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.22em] text-indigo-300 mb-4"><DecryptedText text="Ready when you are" /></div>
        </Reveal>
        <BlurText as="h2" text="Watch a vulnerability get fixed — and proven." className="text-3xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-white leading-[1.06]" />
        <Reveal delay={0.15}>
          <p className="mt-5 text-slate-300 leading-relaxed max-w-2xl mx-auto">
            One click runs the full closed loop against a real vulnerable PHP app in its sandbox: detect, patch, dual-validate, verify live — or roll back automatically.
          </p>
        </Reveal>
        <Reveal delay={0.25}>
          <div className="mt-9 flex flex-wrap justify-center gap-3.5">
            <Magnetic>
              <ClickSpark>
                <motion.button onClick={() => onRunDemo('vuln-php')} disabled={busy} whileTap={{ scale: 0.97 }}
                  className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm shadow-[0_16px_44px_-12px_rgba(16,185,129,0.75)] transition-colors">
                  <Play className="w-4 h-4 transition-transform group-hover:scale-125" />
                  {busy ? 'Running demo loop…' : 'Run the demo loop'}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </motion.button>
              </ClickSpark>
            </Magnetic>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= Footer ================= */
function PremiumFooter({ onOpenConsole }: { onOpenConsole: (t?: ConsoleTab) => void }) {
  const year = new Date().getFullYear();
  const linkCls = 'text-sm text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1';
  return (
    <footer className="relative border-t border-slate-800/90 overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 -top-24 h-48 bg-indigo-500/10 blur-[80px] pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-16 pb-10">
        <Reveal>
          <div className="grid md:grid-cols-4 gap-10">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-lg bg-indigo-600/20 border border-indigo-500/40"><Shield className="w-5 h-5 text-indigo-300" /></span>
                <span className="text-xl font-extrabold tracking-tight text-white">Secure<span className="text-indigo-300">Loop</span></span>
              </div>
              <p className="mt-4 text-sm text-slate-400 leading-relaxed max-w-sm">
                End-to-end automatic repair for web application vulnerabilities — with repair-effect verification and LLM hallucination suppression for PHP + Node.js apps.
              </p>
              <p className="mt-4 font-mono text-[11px] text-slate-500">detect → patch → dual-validate → verify → roll back</p>
            </div>
            <nav aria-label="Explore">
              <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-4">Explore</h3>
              <ul className="space-y-2.5">
                {SECTIONS.map((s) => (
                  <li key={s.id}><button className={linkCls} onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' })}>{s.label}</button></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Console">
              <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-4">Console</h3>
              <ul className="space-y-2.5">
                <li><button className={linkCls} onClick={() => onOpenConsole('dashboard')}>Dashboard <ArrowUpRight className="w-3 h-3" /></button></li>
                <li><button className={linkCls} onClick={() => onOpenConsole('new-scan')}>New Scan <ArrowUpRight className="w-3 h-3" /></button></li>
                <li><button className={linkCls} onClick={() => onOpenConsole('patches')}>Patch Review <ArrowUpRight className="w-3 h-3" /></button></li>
                <li><button className={linkCls} onClick={() => onOpenConsole('targets')}>Bundled Targets <ArrowUpRight className="w-3 h-3" /></button></li>
              </ul>
            </nav>
          </div>
        </Reveal>
        <div aria-hidden className="mt-14 select-none text-center font-extrabold tracking-tight leading-none text-[18vw] lg:text-[11rem] bg-gradient-to-b from-slate-800/70 to-transparent bg-clip-text text-transparent">SecureLoop</div>
        <div className="mt-4 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>© {year} SecureLoop. All repairs verified in sandbox.</span>
          <span className="font-mono">Git snapshots · SHA-256 verified · audit trailed</span>
        </div>
      </div>
    </footer>
  );
}
