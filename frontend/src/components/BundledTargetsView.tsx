import React from 'react';
import { Box, Play } from 'lucide-react';
import type { BundledTarget } from '../types';

interface Props {
  targets: BundledTarget[];
  onScanTarget: (targetKey: string) => void;
  busy: boolean;
}

export function BundledTargetsView({ targets, onScanTarget, busy }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {targets.map((t) => (
        <div key={t.key} className="bg-panel border border-borderdark rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Box className="w-5 h-5 text-indigo-400" />
                {t.name}
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                {t.language}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{t.description}</p>
            <div className="text-xs font-mono text-slate-400">Default Sandbox URL: {t.default_url}</div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {t.vulnerability_classes.map((v) => (
                <span
                  key={v}
                  className="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-borderdark text-slate-300"
                >
                  {v}
                </span>
              ))}
            </div>
          </div>

          <button
            onClick={() => onScanTarget(t.key)}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm transition"
          >
            <Play className="w-4 h-4" />
            Scan Vulnerable Demo App ({t.key})
          </button>
        </div>
      ))}
    </div>
  );
}
