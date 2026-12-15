import React from 'react';

export function SeverityBadge({ severity }: { severity: string }) {
  const styles: Record<string, string> = {
    critical: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    high: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    medium: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    low: 'bg-slate-500/15 text-slate-300 border-slate-500/40',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold uppercase rounded border ${
        styles[severity] || styles.medium
      }`}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Detected: 'bg-slate-700/60 text-slate-200 border-slate-600',
    'Patch Generated': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    Applied: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    Verifying: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    Verified: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    'Rolled Back': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full border ${
        styles[status] || styles.Detected
      }`}
    >
      {status}
    </span>
  );
}

export function LayerBadge({ layer }: { layer: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    frontend_js: { label: 'Frontend JS', cls: 'bg-purple-500/15 text-purple-300 border-purple-500/40' },
    backend_api: { label: 'Backend API', cls: 'bg-blue-500/15 text-blue-300 border-blue-500/40' },
    cloud_infra: { label: 'Cloud / Infra', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/40' },
  };
  const info = map[layer] || { label: layer, cls: 'bg-slate-700 text-slate-200 border-slate-600' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs rounded border ${info.cls}`}>
      {info.label}
    </span>
  );
}
