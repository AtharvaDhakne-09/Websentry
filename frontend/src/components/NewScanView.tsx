import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Globe, Radar, Server } from 'lucide-react';
import { Reveal } from './motion';
import type { BundledTarget } from '../types';

interface Props {
  targets: BundledTarget[];
  onStartScan: (payload: { target_key?: string; target_url?: string; scan_depth: string }) => Promise<void>;
  liveLogs: Array<{ stage: string; progress: number; message: string }>;
  scanning: boolean;
}

export function NewScanView({ targets, onStartScan, liveLogs, scanning }: Props) {
  const [mode, setMode] = useState<'bundled' | 'url'>('bundled');
  const [selectedKey, setSelectedKey] = useState<string>(targets[0]?.key || 'vuln-php');
  const [customUrl, setCustomUrl] = useState('');
  const [depth, setDepth] = useState<'quick' | 'standard' | 'deep'>('standard');
  const [error, setError] = useState<string | null>(null);

  const latestProgress = liveLogs[liveLogs.length - 1]?.progress ?? 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (mode === 'bundled') {
        await onStartScan({ target_key: selectedKey, scan_depth: depth });
      } else {
        if (!customUrl.trim()) {
          setError('Please enter an explicit target http:// or https:// URL.');
          return;
        }
        await onStartScan({ target_url: customUrl.trim(), scan_depth: depth });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start scan');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <Reveal>
      <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Radar className="w-5 h-5 text-indigo-400" />
            Launch Vulnerability Scan
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Scans run in an isolated git-snapshotted sandbox (for bundled targets) or rate-limited DAST/JS bundle mode (for explicit URLs).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode('bundled')}
            className={`p-3 rounded-lg border text-left transition ${
              mode === 'bundled'
                ? 'border-indigo-500 bg-indigo-500/10 text-white'
                : 'border-borderdark bg-slate-900/40 text-slate-400'
            }`}
          >
            <Server className="w-4 h-4 mb-1 text-indigo-400" />
            <div className="text-sm font-medium">Bundled Sandbox Target</div>
            <div className="text-xs text-slate-400">Guaranteed full closed-loop repair</div>
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`p-3 rounded-lg border text-left transition ${
              mode === 'url'
                ? 'border-indigo-500 bg-indigo-500/10 text-white'
                : 'border-borderdark bg-slate-900/40 text-slate-400'
            }`}
          >
            <Globe className="w-4 h-4 mb-1 text-sky-400" />
            <div className="text-sm font-medium">Arbitrary Target URL</div>
            <div className="text-xs text-slate-400">Rate-limited live JS + HTTP probe</div>
          </button>
        </div>

        {mode === 'bundled' ? (
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Select Bundled Target</label>
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="w-full bg-slate-900 border border-borderdark rounded-lg px-3 py-2 text-sm text-white"
            >
              {targets.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.name} ({t.language})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Explicit Target URL</label>
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://staging.example.com"
              className="w-full bg-slate-900 border border-borderdark rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Scan Depth</label>
          <div className="grid grid-cols-3 gap-2">
            {(['quick', 'standard', 'deep'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDepth(d)}
                className={`py-2 px-3 rounded-lg border text-xs font-medium capitalize ${
                  depth === d
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-200'
                    : 'border-borderdark bg-slate-900/40 text-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="text-xs text-rose-400 bg-rose-950/40 border border-rose-500/30 p-3 rounded-lg">{error}</div>}

        <motion.button
          type="submit"
          disabled={scanning}
          whileTap={{ scale: 0.98 }}
          className="relative w-full overflow-hidden py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm shadow-[0_10px_28px_-12px_rgba(99,102,241,0.8)] transition-colors"
        >
          {scanning && <motion.span aria-hidden className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
            animate={{ x: ['-100%', '100%'] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }} />}
          <span className="relative">{scanning ? 'Scan In Progress…' : 'Start Security Scan'}</span>
        </motion.button>
      </form>
      </Reveal>

      {/* Live WebSocket Progress Panel */}
      <Reveal delay={0.1}>
      <div className="glass-panel rounded-2xl p-6 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">Live Scan Pipeline (WebSocket)</h3>
          <span className="text-xs font-mono text-indigo-300">{latestProgress}%</span>
        </div>
        <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden mb-4" role="progressbar" aria-valuenow={latestProgress} aria-valuemin={0} aria-valuemax={100}>
          <motion.div
            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${latestProgress}%` }}
            transition={{ type: 'spring', stiffness: 80, damping: 20 }}
          />
        </div>
        <div className="flex-1 bg-slate-950 border border-borderdark rounded-lg p-3 font-mono text-xs space-y-2 overflow-y-auto max-h-72">
          {liveLogs.length === 0 ? (
            <div className="text-slate-500">Waiting for scan job events...</div>
          ) : (
            liveLogs.map((log, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="text-slate-300">
                <span className="text-indigo-400">[{log.stage}]</span> {log.message}
              </motion.div>
            ))
          )}
        </div>
      </div>
      </Reveal>
    </div>
  );
}
