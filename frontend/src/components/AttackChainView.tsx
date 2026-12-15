import React, { useMemo, useState } from 'react';
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react';
import { ShieldCheck, Workflow } from 'lucide-react';
import type { AttackChain } from '../types';
import { LayerBadge } from './Badges';

interface Props {
  chains: AttackChain[];
  onFixFinding: (findingId: string) => void;
}

export function AttackChainView({ chains, onFixFinding }: Props) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeChain = chains[selectedIdx] || null;

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!activeChain) return { flowNodes: [], flowEdges: [] };
    const layerBorder: Record<string, string> = {
      frontend_js: '#a855f7',
      backend_api: '#3b82f6',
      cloud_infra: '#f97316',
    };

    const flowNodes: Node[] = activeChain.nodes.map((n) => ({
      id: n.id,
      position: n.position,
      data: {
        label: (
          <div className="p-2 text-left space-y-1 min-w-[210px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {n.data.layer.replace('_', ' ')}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                {n.data.cwe}
              </span>
            </div>
            <div className="text-xs font-semibold text-white leading-snug">{n.data.label}</div>
            <div className="text-[11px] font-mono text-slate-400 truncate">{n.data.file_path}</div>
            <div className="text-[10px] text-emerald-300">Status: {n.data.status}</div>
          </div>
        ),
      },
      style: {
        background: '#0f172a',
        border: `2px solid ${layerBorder[n.data.layer] || '#64748b'}`,
        borderRadius: '10px',
        padding: 0,
        width: 245,
      },
    }));

    const flowEdges: Edge[] = activeChain.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label,
      animated: Boolean(e.animated),
      markerEnd: { type: MarkerType.ArrowClosed, color: '#f43f5e' },
      style: { stroke: '#f43f5e', strokeWidth: 2 },
      labelStyle: { fill: '#e2e8f0', fontSize: 10, fontWeight: 500 },
      labelBgStyle: { fill: '#1e293b', fillOpacity: 0.9 },
    }));

    return { flowNodes, flowEdges };
  }, [activeChain]);

  if (chains.length === 0) {
    return (
      <div className="bg-panel border border-borderdark rounded-xl p-10 text-center text-slate-400 text-sm">
        No correlated attack chains found for the selected scan. Run a demo scan on ShopSecure (PHP) or NodePulse (Node.js).
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {chains.map((c, idx) => (
          <button
            key={c.id}
            onClick={() => setSelectedIdx(idx)}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition ${
              idx === selectedIdx
                ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                : 'bg-panel border-borderdark text-slate-400 hover:text-white'
            }`}
          >
            <Workflow className="w-4 h-4" />
            {c.name}
          </button>
        ))}
      </div>

      {activeChain && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 bg-panel border border-borderdark rounded-xl overflow-hidden h-[460px]">
            <ReactFlow nodes={flowNodes} edges={flowEdges} fitView>
              <Background color="#1e293b" gap={18} />
              <Controls />
            </ReactFlow>
          </div>

          <div className="bg-panel border border-borderdark rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <ShieldCheck className="w-5 h-5" />
              Chain-Level Remediation Plan
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeChain.remediation_plan?.strategy}
            </p>
            <div className="space-y-3">
              {(activeChain.remediation_plan?.steps || []).map((step) => (
                <div
                  key={step.priority}
                  className="p-3 rounded-lg bg-slate-900/70 border border-borderdark space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-300">Priority #{step.priority}</span>
                    <LayerBadge layer={step.layer} />
                  </div>
                  <p className="text-xs text-slate-200">{step.action}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-emerald-400">
                      Breaks {step.breaks_links} downstream attack link(s)
                    </span>
                    <button
                      onClick={() => onFixFinding(step.finding_id)}
                      className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                    >
                      Patch Root Link →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
