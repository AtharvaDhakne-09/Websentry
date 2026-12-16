import React from 'react';
import { CheckCircle2, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import type { Finding, VerificationRun } from '../types';
import { StatusBadge } from './Badges';
import { Reveal, SpotlightCard } from './motion';

interface Props {
  verifications: VerificationRun[];
  findings: Finding[];
}

const STATE_STEPS = ['Detected', 'Patch Generated', 'Applied', 'Verifying', 'Verified'];

export function VerificationTimelineView({ verifications, findings }: Props) {
  if (verifications.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">
        No verification runs recorded yet. Open <span className="text-indigo-400">Patch Review</span> and click{' '}
        <span className="text-emerald-400 font-semibold">Apply & Verify in Sandbox</span>.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {verifications.map((ver) => {
        const finding = findings.find((f) => f.id === ver.finding_id);
        const isRolledBack = ver.state === 'Rolled Back';

        return (
          <Reveal key={ver.id}>
          <SpotlightCard className="glass-panel rounded-2xl p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-sm font-semibold text-white">
                    {finding ? finding.title : ver.finding_id}
                  </h3>
                  <StatusBadge status={ver.state} />
                </div>
                <div className="text-xs text-slate-400 mt-1 font-mono">
                  Run {ver.id} · Patch {ver.patch_id} · {ver.duration_ms} ms
                </div>
              </div>
            </div>

            {/* State Machine Progress Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {[...STATE_STEPS.slice(0, 4), isRolledBack ? 'Rolled Back' : 'Verified'].map((step, i) => {
                const reached = ver.timeline.some((t) => t.state === step) || i < 4;
                const activeFinal = i === 4;
                return (
                  <React.Fragment key={step}>
                    <div
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        activeFinal && isRolledBack
                          ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                          : activeFinal
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                          : reached
                          ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200'
                          : 'bg-slate-900 border-borderdark text-slate-500'
                      }`}
                    >
                      {step}
                    </div>
                    {i < 4 && <span className="text-slate-600">→</span>}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Three-Part Verification Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <CheckPanel
                title="1. Attack Replay (Exact Payload)"
                passed={Boolean(ver.attack_replay?.passed)}
                detail={ver.attack_replay?.detail || ''}
                extra={
                  ver.attack_replay?.payload
                    ? JSON.stringify(ver.attack_replay.payload)
                    : undefined
                }
              />
              <CheckPanel
                title="2. Functional Test Suite"
                passed={Boolean(ver.functional_tests?.passed)}
                detail={`${ver.functional_tests?.runner || 'test runner'} (exit ${ver.functional_tests?.exit_code ?? 0})`}
                extra={ver.functional_tests?.output}
              />
              <CheckPanel
                title="3. Regression Scan"
                passed={Boolean(ver.regression_scan?.passed)}
                detail={ver.regression_scan?.detail || ''}
              />
            </div>

            {/* Rollback Audit Evidence */}
            {ver.rollback_performed && (
              <div className="bg-rose-950/30 border border-rose-500/40 rounded-lg p-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-300 font-semibold text-xs">
                  <RotateCcw className="w-4 h-4" />
                  Automatic Git Snapshot Rollback Executed
                </div>
                <p className="text-xs text-rose-200">
                  <span className="font-semibold">Reason:</span> {ver.rollback_reason}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-slate-300 pt-1">
                  <div className="bg-slate-950/80 p-2 rounded border border-borderdark truncate">
                    Pre-Patch SHA-256: {ver.pre_patch_hash}
                  </div>
                  <div className="bg-slate-950/80 p-2 rounded border border-borderdark truncate">
                    Post-Rollback SHA-256: {ver.post_rollback_hash}{' '}
                    {ver.pre_patch_hash === ver.post_rollback_hash ? '(EXACT MATCH)' : '(MISMATCH)'}
                  </div>
                </div>
              </div>
            )}

            {/* Timeline Log */}
            <div className="border-t border-borderdark pt-3 space-y-1.5">
              {ver.timeline.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {new Date(item.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="font-semibold text-indigo-300 shrink-0">[{item.state}]</span>
                  <span>{item.detail}</span>
                </div>
              ))}
            </div>
          </SpotlightCard>
          </Reveal>
        );
      })}
    </div>
  );
}

function CheckPanel({
  title,
  passed,
  detail,
  extra,
}: {
  title: string;
  passed: boolean;
  detail: string;
  extra?: string;
}) {
  return (
    <div className="bg-slate-900/70 border border-borderdark rounded-lg p-3.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white">{title}</span>
        {passed ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        ) : (
          <XCircle className="w-4 h-4 text-rose-400" />
        )}
      </div>
      <p className="text-xs text-slate-300">{detail}</p>
      {extra && (
        <pre className="text-[11px] font-mono bg-slate-950 border border-borderdark rounded p-2 text-slate-400 overflow-x-auto max-h-24">
          {extra}
        </pre>
      )}
    </div>
  );
}
