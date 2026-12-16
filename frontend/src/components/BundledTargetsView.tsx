import React from 'react';
import { motion } from 'framer-motion';
import { Box, Play } from 'lucide-react';
import type { BundledTarget } from '../types';
import { Magnetic, SpotlightCard, EASE } from './motion';

interface Props {
  targets: BundledTarget[];
  onScanTarget: (targetKey: string) => void;
  busy: boolean;
}

export function BundledTargetsView({ targets, onScanTarget, busy }: Props) {
  return (
    <motion.div className="grid grid-cols-1 md:grid-cols-2 gap-6" initial="hidden" whileInView="show" viewport={{ once: true, margin: '-30px' }}
      variants={{ show: { transition: { staggerChildren: 0.09 } } }}>
      {targets.map((t) => (
        <motion.div key={t.key} variants={{ hidden: { opacity: 0, y: 18, filter: 'blur(4px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55, ease: EASE } } }}>
          <SpotlightCard tilt className="h-full bg-panel/80 backdrop-blur border border-borderdark rounded-2xl p-6 flex flex-col justify-between space-y-4 hover:border-indigo-500/40 transition-colors">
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
                {t.vulnerability_classes.map((v, vi) => (
                  <motion.span key={v} initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}
                    transition={{ delay: 0.15 + vi * 0.04, duration: 0.3, ease: EASE }}
                    whileHover={{ scale: 1.06 }}
                    className="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-borderdark text-slate-300 cursor-default">
                    {v}
                  </motion.span>
                ))}
              </div>
            </div>
            <Magnetic className="w-full" strength={0.12}>
              <motion.button
                onClick={() => onScanTarget(t.key)}
                disabled={busy}
                whileTap={{ scale: 0.98 }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm shadow-[0_10px_28px_-12px_rgba(16,185,129,0.7)] transition-colors"
              >
                <Play className="w-4 h-4" />
                Scan Vulnerable Demo App ({t.key})
              </motion.button>
            </Magnetic>
          </SpotlightCard>
        </motion.div>
      ))}
    </motion.div>
  );
}
