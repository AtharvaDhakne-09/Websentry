import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Clock,
  FileText,
  GitCompare,
  LayoutDashboard,
  Radar,
  Shield,
  ShieldAlert,
  Workflow,
} from 'lucide-react';
import { api } from './api';
import { AttackChainView } from './components/AttackChainView';
import { AuditTrailView } from './components/AuditTrailView';
import { BundledTargetsView } from './components/BundledTargetsView';
import { DashboardView } from './components/DashboardView';
import { NewScanView } from './components/NewScanView';
import { PatchReviewView } from './components/PatchReviewView';
import { ScanResultsView } from './components/ScanResultsView';
import { VerificationTimelineView } from './components/VerificationTimelineView';
import type {
  AttackChain,
  AuditLog,
  BundledTarget,
  DashboardData,
  Finding,
  Patch,
  Scan,
  VerificationRun,
} from './types';

type Tab =
  | 'dashboard'
  | 'new-scan'
  | 'results'
  | 'chains'
  | 'patches'
  | 'verifications'
  | 'audit'
  | 'targets';

const NAV_ITEMS: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'new-scan', label: 'New Scan', icon: <Radar className="w-4 h-4" /> },
  { id: 'results', label: 'Scan Results', icon: <ShieldAlert className="w-4 h-4" /> },
  { id: 'chains', label: 'Attack Chain Graph', icon: <Workflow className="w-4 h-4" /> },
  { id: 'patches', label: 'Patch Review', icon: <GitCompare className="w-4 h-4" /> },
  { id: 'verifications', label: 'Verification Timeline', icon: <Clock className="w-4 h-4" /> },
  { id: 'audit', label: 'Audit Trail', icon: <FileText className="w-4 h-4" /> },
  { id: 'targets', label: 'Bundled Targets', icon: <Box className="w-4 h-4" /> },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [targets, setTargets] = useState<BundledTarget[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);
  const [activeScanId, setActiveScanId] = useState<string | undefined>(undefined);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [chains, setChains] = useState<AttackChain[]>([]);
  const [patches, setPatches] = useState<Patch[]>([]);
  const [verifications, setVerifications] = useState<VerificationRun[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);

  const [liveLogs, setLiveLogs] = useState<Array<{ stage: string; progress: number; message: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const loadAll = useCallback(async (scanIdOverride?: string) => {
    try {
      const [dash, tgts, scs] = await Promise.all([api.dashboard(), api.targets(), api.listScans()]);
      setDashboard(dash);
      setTargets(tgts);
      setScans(scs);

      const effectiveScanId = scanIdOverride ?? activeScanId ?? scs[0]?.id;
      if (effectiveScanId && !activeScanId && !scanIdOverride) {
        setActiveScanId(effectiveScanId);
      }

      const [fnds, chns, pts, vers, logs] = await Promise.all([
        api.listFindings(effectiveScanId),
        api.listChains(effectiveScanId),
        api.listPatches(effectiveScanId),
        api.listVerifications(effectiveScanId),
        api.listAuditLogs(effectiveScanId),
      ]);
      setFindings(fnds);
      setChains(chns);
      setPatches(pts);
      setVerifications(vers);
      setAuditLogs(logs);
    } catch (err) {
      console.error(err);
    }
  }, [activeScanId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const attachScanWebSocket = useCallback(
    (scanId: string) => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/scans/${scanId}`);
      wsRef.current = ws;

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.type === 'scan_progress') {
            setLiveLogs((prev) => [...prev, { stage: data.stage, progress: data.progress, message: data.message }]);
          } else if (data.type === 'scan_completed') {
            setLiveLogs((prev) => [...prev, { stage: 'done', progress: 100, message: data.message }]);
            setToast(data.message);
            setBusy(false);
            void loadAll(scanId);
          } else if (data.type === 'scan_failed') {
            setToast(`Scan failed: ${data.message}`);
            setBusy(false);
            void loadAll(scanId);
          } else if (data.type === 'patch_generated' || data.type === 'verification_completed') {
            void loadAll(scanId);
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      // Fallback poll in case WS completes before client subscribes
      const timer = window.setInterval(async () => {
        try {
          const s = await api.getScan(scanId);
          if (s.status === 'completed' || s.status === 'failed') {
            window.clearInterval(timer);
            setBusy(false);
            await loadAll(scanId);
          }
        } catch {
          window.clearInterval(timer);
        }
      }, 1500);
    },
    [loadAll]
  );

  async function handleRunDemo(targetKey = 'vuln-php') {
    setBusy(true);
    setLiveLogs([{ stage: 'init', progress: 2, message: `Starting demo closed-loop scan on ${targetKey}...` }]);
    try {
      const scan = await api.runDemoScan(targetKey, true);
      setActiveScanId(scan.id);
      attachScanWebSocket(scan.id);
      setToast(`Demo scan ${scan.id} started on ${scan.target_name}`);
    } catch (err) {
      setBusy(false);
      setToast(err instanceof Error ? err.message : 'Demo scan failed');
    }
  }

  async function handleStartScan(payload: { target_key?: string; target_url?: string; scan_depth: string }) {
    setBusy(true);
    setLiveLogs([{ stage: 'init', progress: 2, message: 'Queuing scan job...' }]);
    const scan = await api.createScan(payload);
    setActiveScanId(scan.id);
    attachScanWebSocket(scan.id);
    setToast(`Scan ${scan.id} started`);
  }

  async function handleGeneratePatch(finding: Finding, simulateBad = false) {
    setBusy(true);
    setSelectedFindingId(finding.id);
    try {
      const patch = await api.generatePatch(finding.id, simulateBad, 3);
      setToast(
        `Patch ${patch.id} generated (${patch.generation_source}, confidence ${Math.round(
          patch.confidence_score * 100
        )}%)`
      );
      await loadAll(activeScanId);
      setTab('patches');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Patch generation failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyAndVerify(findingId: string, patchId: string) {
    setBusy(true);
    try {
      const ver = await api.verifyFinding(findingId, patchId);
      setToast(
        ver.state === 'Verified'
          ? `Verified! Attack neutralized & functional tests passed (${ver.duration_ms}ms).`
          : `Rolled Back! ${ver.rollback_reason}`
      );
      await loadAll(activeScanId);
      setTab('verifications');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slatebg text-slate-100">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-panel border-b md:border-b-0 md:border-r border-borderdark flex flex-col shrink-0">
        <div className="p-5 border-b border-borderdark flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-600/20 border border-indigo-500/40">
            <Shield className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="font-bold text-white tracking-tight">SecureLoop</div>
            <div className="text-[11px] text-slate-400">PHP + Node.js Auto-Repair</div>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1 overflow-x-auto md:overflow-visible flex md:block gap-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                tab === item.id
                  ? 'bg-indigo-600/20 text-indigo-200 border border-indigo-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-borderdark text-[11px] text-slate-500 space-y-1 hidden md:block">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <Activity className="w-3.5 h-3.5" />
            Sandbox Isolation Active
          </div>
          <div>Git Snapshot Rollback Ready</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-panel/60 border-b border-borderdark px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-white">
              {NAV_ITEMS.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-[11px] text-slate-400">
              Closed-Loop Automatic Code Repair · Dual-Validation Hallucination Suppression · Git Rollback
            </p>
          </div>

          <div className="flex items-center gap-3">
            {scans.length > 0 && (
              <select
                value={activeScanId || ''}
                onChange={(e) => {
                  setActiveScanId(e.target.value);
                  void loadAll(e.target.value);
                }}
                className="bg-slate-900 border border-borderdark rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                {scans.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.target_name} ({s.id}) — {s.status}
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        {toast && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-indigo-950/60 border border-indigo-500/40 text-xs text-indigo-200 flex items-center justify-between">
            <span>{toast}</span>
            <button onClick={() => setToast(null)} className="text-indigo-400 hover:text-white ml-4">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-6 overflow-y-auto">
          {tab === 'dashboard' && (
            <DashboardView
              dashboard={dashboard}
              onRunDemo={handleRunDemo}
              onSelectScan={(scan) => {
                setActiveScanId(scan.id);
                void loadAll(scan.id);
                setTab('results');
              }}
              demoRunning={busy}
            />
          )}

          {tab === 'new-scan' && (
            <NewScanView
              targets={targets}
              onStartScan={handleStartScan}
              liveLogs={liveLogs}
              scanning={busy}
            />
          )}

          {tab === 'results' && (
            <ScanResultsView
              findings={findings}
              onGeneratePatch={(f, sim) => void handleGeneratePatch(f, sim)}
              onInspectPatch={(f) => {
                setSelectedFindingId(f.id);
                setTab('patches');
              }}
              busyFindingId={busy ? selectedFindingId : null}
            />
          )}

          {tab === 'chains' && (
            <AttackChainView
              chains={chains}
              onFixFinding={(findingId) => {
                setSelectedFindingId(findingId);
                setTab('patches');
              }}
            />
          )}

          {tab === 'patches' && (
            <PatchReviewView
              findings={findings}
              patches={patches}
              selectedFindingId={selectedFindingId}
              onSelectFinding={setSelectedFindingId}
              onGeneratePatch={handleGeneratePatch}
              onApplyAndVerify={handleApplyAndVerify}
              busy={busy}
            />
          )}

          {tab === 'verifications' && (
            <VerificationTimelineView verifications={verifications} findings={findings} />
          )}

          {tab === 'audit' && <AuditTrailView logs={auditLogs} scanId={activeScanId} />}

          {tab === 'targets' && (
            <BundledTargetsView
              targets={targets}
              onScanTarget={(key) => {
                void handleRunDemo(key);
                setTab('dashboard');
              }}
              busy={busy}
            />
          )}
        </main>
      </div>
    </div>
  );
}
