import React from 'react';
import { GitBranch, Link2, Wrench } from 'lucide-react';
import { Reveal } from './motion';
import type { Finding } from '../types';
import { LayerBadge, SeverityBadge, StatusBadge } from './Badges';

interface Props {
  findings: Finding[];
  onGeneratePatch: (finding: Finding, simulateBad?: boolean) => void;
  onInspectPatch: (finding: Finding) => void;
  busyFindingId: string | null;
}

const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'] as const;

export function ScanResultsView({ findings, onGeneratePatch, onInspectPatch, busyFindingId }: Props) {
  if (findings.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">
        No findings for the selected scan yet. Run a scan from Dashboard or New Scan.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {SEVERITY_ORDER.map((sev) => {
        const group = findings.filter((f) => f.severity === sev);
        if (group.length === 0) return null;
        return (
          <Reveal key={sev}>
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-900/60 border-b border-borderdark flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SeverityBadge severity={sev} />
                <span className="text-sm font-semibold text-white capitalize">{sev} Severity</span>
              </div>
              <span className="text-xs text-slate-400">{group.length} finding(s)</span>
            </div>
            <div className="divide-y divide-borderdark">
              {group.map((f) => (
                <div key={f.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors hover:bg-indigo-500/[0.04]">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white text-sm">{f.title}</span>
                      <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {f.cwe}
                      </span>
                      <LayerBadge layer={f.layer} />
                      <StatusBadge status={f.status} />
                      {f.chain_id && (
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                          <Link2 className="w-3 h-3" /> Chain: {f.chain_id}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      {f.file_path}:{f.line_number} {f.endpoint ? `· ${f.endpoint}` : ''}
                    </div>
                    <p className="text-xs text-slate-300">{f.evidence}</p>
                    {f.code_snippet && (
                      <pre className="text-xs bg-slate-950 border border-borderdark rounded px-2.5 py-1.5 text-amber-200 overflow-x-auto">
                        {f.code_snippet}
                      </pre>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onGeneratePatch(f, false)}
                      disabled={busyFindingId === f.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-medium text-white"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      {busyFindingId === f.id ? 'Generating...' : 'Generate Patch'}
                    </button>
                    <button
                      onClick={() => onInspectPatch(f)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium text-slate-200"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      Review / Verify
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          </Reveal>
        );
      })}
    </div>
  );
}
