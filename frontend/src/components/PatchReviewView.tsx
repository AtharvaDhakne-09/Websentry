import React, { useState } from 'react';
import { DiffEditor } from '@monaco-editor/react';
import { AlertTriangle, CheckCircle2, Play, Sparkles, XCircle } from 'lucide-react';
import type { Finding, Patch } from '../types';
import { StatusBadge } from './Badges';

interface Props {
  findings: Finding[];
  patches: Patch[];
  selectedFindingId: string | null;
  onSelectFinding: (findingId: string) => void;
  onGeneratePatch: (finding: Finding, simulateBadPatch: boolean) => Promise<void>;
  onApplyAndVerify: (findingId: string, patchId: string) => Promise<void>;
  busy: boolean;
}

export function PatchReviewView({
  findings,
  patches,
  selectedFindingId,
  onSelectFinding,
  onGeneratePatch,
  onApplyAndVerify,
  busy,
}: Props) {
  const [simulateBad, setSimulateBad] = useState(false);

  const activeFinding =
    findings.find((f) => f.id === selectedFindingId) ||
    findings.find((f) => patches.some((p) => p.finding_id === f.id)) ||
    findings[0] ||
    null;

  const activePatch = activeFinding
    ? patches.find((p) => p.finding_id === activeFinding.id) || null
    : null;

  if (!activeFinding) {
    return (
      <div className="bg-panel border border-borderdark rounded-xl p-10 text-center text-slate-400 text-sm">
        No findings available to review. Run a scan first.
      </div>
    );
  }

  const vr = activePatch?.validation_report;

  return (
    <div className="space-y-5">
      {/* Selector & Controls */}
      <div className="bg-panel border border-borderdark rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeFinding.id}
            onChange={(e) => onSelectFinding(e.target.value)}
            className="bg-slate-900 border border-borderdark rounded-lg px-3 py-2 text-sm text-white max-w-md"
          >
            {findings.map((f) => (
              <option key={f.id} value={f.id}>
                [{f.severity.toUpperCase()}] {f.title} ({f.file_path})
              </option>
            ))}
          </select>
          <StatusBadge status={activeFinding.status} />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={simulateBad}
              onChange={(e) => setSimulateBad(e.target.checked)}
              className="rounded border-amber-500"
            />
            Simulate Bad Patch (Demo Rollback)
          </label>

          <button
            onClick={() => onGeneratePatch(activeFinding, simulateBad)}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white"
          >
            <Sparkles className="w-4 h-4" />
            {busy ? 'Working...' : activePatch ? 'Regenerate Patch' : 'Generate Patch'}
          </button>

          {activePatch && (
            <button
              onClick={() => onApplyAndVerify(activeFinding.id, activePatch.id)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
            >
              <Play className="w-4 h-4" />
              Apply & Verify in Sandbox
            </button>
          )}
        </div>
      </div>

      {!activePatch ? (
        <div className="bg-panel border border-borderdark rounded-xl p-10 text-center text-slate-400 text-sm">
          No patch generated yet for <span className="text-white font-medium">{activeFinding.title}</span>. Click{' '}
          <span className="text-indigo-400 font-semibold">Generate Patch</span> above to run LLM/template synthesis + dual validation.
        </div>
      ) : (
        <>
          {/* Explanation + Confidence + Generation Source */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-panel border border-borderdark rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Patch Explanation ({activePatch.file_path})
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded border font-mono ${
                    activePatch.generation_source === 'LLM-generated'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : activePatch.generation_source === 'simulated-bad'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                  }`}
                >
                  {activePatch.generation_source} · {activePatch.model_name}
                </span>
              </div>
              <p className="text-sm text-slate-200">{activePatch.explanation}</p>
            </div>

            <div className="bg-panel border border-borderdark rounded-xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">Confidence Score</span>
                <span className="text-xl font-bold text-white">
                  {Math.round(activePatch.confidence_score * 100)}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden my-2">
                <div
                  className={`h-full ${
                    activePatch.confidence_score >= 0.75 ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.round(activePatch.confidence_score * 100)}%` }}
                />
              </div>
              <div className="text-xs text-slate-400">
                Retries used: <span className="text-slate-200 font-mono">{activePatch.retries_used}</span>
              </div>
            </div>
          </div>

          {/* Side-by-Side Monaco Diff Viewer */}
          <div className="bg-panel border border-borderdark rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-borderdark flex items-center justify-between text-xs text-slate-400">
              <span>Side-by-Side Code Diff (Original vs. Sandboxed Patch)</span>
              <span className="font-mono">{activePatch.file_path}</span>
            </div>
            <div className="h-[380px]">
              <DiffEditor
                original={activePatch.original_code}
                modified={activePatch.patched_code}
                language={activeFinding.language === 'php' ? 'php' : activeFinding.language === 'json' ? 'json' : 'javascript'}
                theme="vs-dark"
                options={{ readOnly: true, renderSideBySide: true, minimap: { enabled: false }, fontSize: 12 }}
              />
            </div>
          </div>

          {/* Dual Validation Report */}
          {vr && (
            <div className="bg-panel border border-borderdark rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Hallucination Suppression — Dual Validation Report
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    vr.passed ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {vr.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  {vr.failure_summary}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <ValidationCard
                  title="1. Syntax / Parse"
                  passed={Boolean(vr.syntax_check?.passed)}
                  subtitle={vr.syntax_check?.tool || ''}
                  detail={vr.syntax_check?.detail || ''}
                />
                <ValidationCard
                  title="2. Static Security"
                  passed={Boolean(vr.static_analysis?.passed)}
                  subtitle={vr.static_analysis?.tool || ''}
                  detail={
                    vr.static_analysis?.issues?.length
                      ? vr.static_analysis.issues.join('; ')
                      : 'No dangerous sink patterns detected.'
                  }
                />
                <ValidationCard
                  title="3. Counterexample Tests"
                  passed={Boolean(vr.counterexample_tests?.passed)}
                  subtitle={`${vr.counterexample_tests?.cases?.length || 0} generated & executed`}
                  detail={
                    vr.counterexample_tests?.cases
                      ?.map((c) => `${c.passed ? 'PASS' : 'FAIL'}: ${c.name}`)
                      .join(' | ') || ''
                  }
                />
                <ValidationCard
                  title="4. Differential Check"
                  passed={Boolean(vr.differential_check?.passed)}
                  subtitle={vr.differential_check?.mode || ''}
                  detail={vr.differential_check?.detail || ''}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ValidationCard({
  title,
  passed,
  subtitle,
  detail,
}: {
  title: string;
  passed: boolean;
  subtitle: string;
  detail: string;
}) {
  return (
    <div className="bg-slate-900/70 border border-borderdark rounded-lg p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white">{title}</span>
        {passed ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        ) : (
          <XCircle className="w-4 h-4 text-rose-400" />
        )}
      </div>
      <div className="text-[11px] font-mono text-indigo-300">{subtitle}</div>
      <p className="text-xs text-slate-300 break-words">{detail}</p>
    </div>
  );
}
