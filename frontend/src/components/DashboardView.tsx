import React from 'react';
import { motion } from 'framer-motion';
import { Activity, ArrowRight, CheckCircle2, Clock, Play, RotateCcw, ShieldAlert, Workflow } from 'lucide-react';
import { AuroraBackground, BlurText, CountUp, DecryptedText, GradientText, Magnetic, Reveal, SpotlightCard, ClickSpark, EASE } from './motion';
import type { DashboardData, Scan } from '../types';

interface Props {
  dashboard: DashboardData | null;
  onRunDemo: (targetKey?: string) => void;
  onSelectScan: (scan: Scan) => void;
  demoRunning: boolean;
}

export function DashboardView({ dashboard, onRunDemo, onSelectScan, demoRunning }: Props) {
  const sev = dashboard?.severity_counts || {};
  const recent = dashboard?.recent_scans || [];

  return (
    <div className="space-y-6">
      <Reveal>
      <section className="hero-frame relative overflow-hidden rounded-2xl p-6 sm:p-8" aria-label="SecureLoop demo">
        <AuroraBackground />
        <motion.div aria-hidden className="absolute right-6 top-6 hidden lg:block text-indigo-400/70"
          animate={{ y: [0, -8, 0], rotate: [0, 4, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
          <ShieldAlert className="w-10 h-10" />
        </motion.div>
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-indigo-300 bg-indigo-500/10 border border-indigo-500/30 rounded-full px-3 py-1 mb-3">
              <DecryptedText text="Closed-Loop Auto-Repair Platform" />
            </div>
            <BlurText as="h2" text="One-Click End-to-End Verification Demo" className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight" />
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              An end-to-end automatic repair system for web application vulnerabilities with repair-effect verification and{' '}
              <GradientText className="font-semibold">LLM hallucination suppression</GradientText>
              {' '}— focused on PHP + Node.js web apps as the vertical scenario.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[11px] font-mono text-slate-400">
              <span>detect → patch</span><span className="text-indigo-400">→</span><span>dual-validate</span><span className="text-indigo-400">→</span><span>verify live</span><span className="text-emerald-400">→</span><span>auto rollback</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Magnetic>
              <ClickSpark>
                <motion.button
                  onClick={() => onRunDemo('vuln-php')}
                  disabled={demoRunning}
                  whileTap={{ scale: 0.97 }}
                  className="group inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm shadow-[0_10px_30px_-10px_rgba(16,185,129,0.7)] transition-colors"
                >
                  <Play className="w-4 h-4 transition-transform group-hover:scale-125" />
                  {demoRunning ? 'Running Demo Loop…' : 'Run Demo Scan (PHP)'}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </motion.button>
              </ClickSpark>
            </Magnetic>
            <Magnetic>
              <button
                onClick={() => onRunDemo('vuln-node')}
                disabled={demoRunning}
                className="group inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-800/80 backdrop-blur hover:bg-slate-700 border border-slate-600 disabled:opacity-50 text-slate-100 font-medium text-sm transition-colors hover:border-slate-400/60"
              >
                <Play className="w-4 h-4 transition-transform group-hover:scale-125" />
                Demo (Node.js)
              </button>
            </Magnetic>
          </div>
        </div>
        <div className="relative mt-6 flex justify-center" aria-hidden="true">
          <motion.div animate={{ y: [0, 6, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="flex flex-col items-center gap-1 text-slate-500">
            <span className="text-[10px] font-mono tracking-widest">SCROLL</span>
            <span className="block w-px h-6 bg-gradient-to-b from-indigo-400/70 to-transparent" />
          </motion.div>
        </div>
      </section>
      </Reveal>

      {/* KPI Grid */}
      <motion.div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
        initial="hidden" whileInView="show" viewport={{ once: true, margin: '-30px' }}
        variants={{ show: { transition: { staggerChildren: 0.07 } } }}>
        <KpiCard icon={<Activity className="w-5 h-5 text-sky-400" />} label="Total Scans" value={dashboard?.total_scans ?? 0} />
        <KpiCard icon={<ShieldAlert className="w-5 h-5 text-rose-400" />} label="Total Findings" value={dashboard?.total_findings ?? 0}
          sub={`Crit: ${sev.critical ?? 0} · High: ${sev.high ?? 0}`} glow="rgba(244,63,94,0.14)" />
        <KpiCard icon={<Workflow className="w-5 h-5 text-purple-400" />} label="Attack Chains" value={dashboard?.total_chains ?? 0}
          sub="Cross-stack paths" glow="rgba(192,132,252,0.14)" />
        <KpiCard icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />} label="Repair Success Rate" value={dashboard?.repair_success_rate ?? 0} suffix="%"
          sub={`Verified: ${dashboard?.verified_repairs ?? 0} · Rolled Back: ${dashboard?.rolled_back_repairs ?? 0}`} glow="rgba(52,211,153,0.14)" />
        <KpiCard icon={<Clock className="w-5 h-5 text-amber-400" />} label="Avg Verification Time" value={dashboard?.avg_verification_ms ?? 0} suffix=" ms"
          sub="Replay + Tests + Regression" glow="rgba(251,191,36,0.13)" />
      </motion.div>

      {/* Recent Scans */}
      <Reveal>
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-borderdark flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Recent Scans & Sandbox Snapshots</h3>
          <span className="text-xs text-slate-400">{recent.length} recorded</span>
        </div>
        {recent.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No scans yet. Click <span className="text-emerald-400 font-medium">Run Demo Scan (PHP)</span> above to launch the full closed-loop pipeline.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-900/70 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Sandbox</th>
                  <th className="px-4 py-3">Findings</th>
                  <th className="px-4 py-3">Chains</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderdark">
                {recent.map((scan, i) => (
                  <motion.tr key={scan.id} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.3), ease: EASE }}
                    className="hover:bg-slate-900/60 transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{scan.target_name}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono text-xs">{scan.target_url}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {scan.sandbox_mode}
                      {scan.snapshot_commit && (
                        <span className="ml-1.5 font-mono text-slate-500">({scan.snapshot_commit.slice(0, 7)})</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{scan.summary?.total_findings ?? 0}</td>
                    <td className="px-4 py-3 text-purple-300">{scan.summary?.attack_chains ?? 0}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-xs rounded-full border ${
                          scan.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : scan.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {scan.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => onSelectScan(scan)}
                        className="group/link inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        Inspect Results <ArrowRight className="w-3 h-3 transition-transform group-hover/link:translate-x-0.5" />
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </Reveal>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  suffix = '',
  sub,
  glow,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  suffix?: string;
  sub?: string;
  glow?: string;
}) {
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 16, filter: 'blur(4px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.5, ease: EASE } } }}>
      <SpotlightCard tilt glow={glow} className="h-full bg-panel/80 backdrop-blur border border-borderdark rounded-2xl p-4 hover:border-slate-500/60 transition-colors">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400 font-medium">{label}</span>
          <span className="transition-transform duration-300 group-hover/spot:scale-110">{icon}</span>
        </div>
        <div className="text-2xl font-bold text-white mt-2 tabular-nums">
          <CountUp value={value} suffix={suffix} />
        </div>
        {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
      </SpotlightCard>
    </motion.div>
  );
}
