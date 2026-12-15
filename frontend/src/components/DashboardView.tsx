import React from 'react';
import { Activity, CheckCircle2, Clock, Play, RotateCcw, ShieldAlert, Workflow } from 'lucide-react';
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
      <div className="bg-gradient-to-r from-indigo-950/70 via-slate-900 to-emerald-950/50 border border-indigo-500/30 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1">
            Closed-Loop Auto-Repair Platform
          </div>
          <h2 className="text-xl font-bold text-white">One-Click End-to-End Verification Demo</h2>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            An end-to-end automatic repair system for web application vulnerabilities with repair-effect verification and LLM hallucination suppression — focused on PHP + Node.js web apps as the vertical scenario.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => onRunDemo('vuln-php')}
            disabled={demoRunning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm transition"
          >
            <Play className="w-4 h-4" />
            {demoRunning ? 'Running Demo Loop...' : 'Run Demo Scan (PHP)'}
          </button>
          <button
            onClick={() => onRunDemo('vuln-node')}
            disabled={demoRunning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 disabled:opacity-50 text-slate-100 font-medium text-sm transition"
          >
            <Play className="w-4 h-4" />
            Demo (Node.js)
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          icon={<Activity className="w-5 h-5 text-sky-400" />}
          label="Total Scans"
          value={String(dashboard?.total_scans ?? 0)}
        />
        <KpiCard
          icon={<ShieldAlert className="w-5 h-5 text-rose-400" />}
          label="Total Findings"
          value={String(dashboard?.total_findings ?? 0)}
          sub={`Crit: ${sev.critical ?? 0} · High: ${sev.high ?? 0}`}
        />
        <KpiCard
          icon={<Workflow className="w-5 h-5 text-purple-400" />}
          label="Attack Chains"
          value={String(dashboard?.total_chains ?? 0)}
          sub="Cross-stack paths"
        />
        <KpiCard
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
          label="Repair Success Rate"
          value={`${dashboard?.repair_success_rate ?? 0}%`}
          sub={`Verified: ${dashboard?.verified_repairs ?? 0} · Rolled Back: ${dashboard?.rolled_back_repairs ?? 0}`}
        />
        <KpiCard
          icon={<Clock className="w-5 h-5 text-amber-400" />}
          label="Avg Verification Time"
          value={`${dashboard?.avg_verification_ms ?? 0} ms`}
          sub="Replay + Tests + Regression"
        />
      </div>

      {/* Recent Scans */}
      <div className="bg-panel border border-borderdark rounded-xl overflow-hidden">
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
                {recent.map((scan) => (
                  <tr key={scan.id} className="hover:bg-slate-900/40">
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
                        className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                      >
                        Inspect Results →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-panel border border-borderdark rounded-xl p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400 font-medium">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-bold text-white mt-2">{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  );
}
