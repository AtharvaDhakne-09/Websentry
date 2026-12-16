import React, { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import type { AuditLog } from '../types';
import { Reveal } from './motion';

interface Props {
  logs: AuditLog[];
  scanId?: string;
}

export function AuditTrailView({ logs, scanId }: Props) {
  const [filterType, setFilterType] = useState<string>('all');
  const eventTypes = ['all', ...Array.from(new Set(logs.map((l) => l.event_type)))];
  const filtered = filterType === 'all' ? logs : logs.filter((l) => l.event_type === filterType);

  const exportUrl = scanId
    ? `/api/audit-logs/export?scan_id=${encodeURIComponent(scanId)}`
    : '/api/audit-logs/export';

  return (
    <div className="space-y-4">
      <Reveal>
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-indigo-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">LLM, Validation & Rollback Audit Trail</h3>
            <p className="text-xs text-slate-400">
              Every LLM/template call, patch attempt, validation step, retry, and git rollback is logged.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-slate-900 border border-borderdark rounded-lg px-3 py-1.5 text-xs text-white"
          >
            {eventTypes.map((t) => (
              <option key={t} value={t}>
                {t === 'all' ? 'All Events' : t}
              </option>
            ))}
          </select>

          <a
            href={exportUrl}
            download="secureloop-audit-trail.json"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium text-white"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </a>
        </div>
      </div>
      </Reveal>

      <Reveal delay={0.08}>
      <div className="glass-panel rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No audit events recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900/70 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderdark">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/40 align-top">
                    <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-indigo-300 whitespace-nowrap">{log.event_type}</td>
                    <td className="px-4 py-3 text-slate-200 whitespace-nowrap">{log.source}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded border ${
                          log.status.includes('fail') || log.status.includes('rolled')
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : log.status.includes('pass') || log.status.includes('verified') || log.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-300 max-w-xl break-all">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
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
