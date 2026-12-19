import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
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
import { AuditTrailView } from './components/AuditTrailView';
import { BundledTargetsView } from './components/BundledTargetsView';
import { DashboardView } from './components/DashboardView';
import { LandingView, type ConsoleTab } from './components/LandingView';
import { NewScanView } from './components/NewScanView';
// Heavy views (React Flow / Monaco) loaded on demand to keep first paint lean
const AttackChainView = lazy(() => import('./components/AttackChainView').then((m) => ({ default: m.AttackChainView })));
const PatchReviewView = lazy(() => import('./components/PatchReviewView').then((m) => ({ default: m.PatchReviewView })));
import { ScanResultsView } from './components/ScanResultsView';
import { VerificationTimelineView } from './components/VerificationTimelineView';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CursorGlow, DecryptedText, EASE } from './components/motion';
import { Sidebar, SidebarBody, SidebarLabel, SidebarLink, useSidebar } from './components/ui/sidebar';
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
  | 'home'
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

function ConsoleLogo() {
  const { open, animate } = useSidebar();
  return (
    <a href="#" onClick={(e) => e.preventDefault()} className="relative z-20 flex items-center gap-2.5 px-1.5 py-1.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-indigo-500/40 bg-indigo-600/20 shadow-[0_0_24px_rgba(99,102,241,0.25)]">
        <Shield className="h-[18px] w-[18px] text-indigo-300" />
      </span>
      <motion.span
        animate={{
          display: animate ? (open ? 'inline-block' : 'none') : 'inline-block',
          opacity: animate ? (open ? 1 : 0) : 1,
        }}
        transition={{ duration: 0.15 }}
        className="min-w-0 overflow-hidden whitespace-nowrap"
      >
        <span className="block text-sm font-bold tracking-tight text-white">SecureLoop</span>
        <span className="block text-[10px] text-slate-400">Auto-Repair Console</span>
      </motion.span>
    </a>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
  const reduceMotion = useReducedMotion();
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setBooted(true), reduceMotion ? 0 : 650);
    return () => window.clearTimeout(t);
  }, [reduceMotion]);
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

  if (tab === 'home') {
    return (
      <div className="min-h-screen bg-slatebg text-slate-100 relative">
        <CursorGlow />
        <LandingView
          dashboard={dashboard}
          recentScans={dashboard?.recent_scans ?? []}
          busy={busy}
          onRunDemo={(key) => { setTab('dashboard'); void handleRunDemo(key); }}
          onOpenConsole={(t?: ConsoleTab) => { setTab(t ?? 'dashboard'); window.scrollTo({ top: 0 }); }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slatebg text-slate-100 relative">
      {/* Brief brand preloader — no artificial delay beyond 650ms */}
      <AnimatePresence>
        {!booted && (
          <motion.div key="boot" exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.35, ease: EASE }}
            className="fixed inset-0 z-50 grid place-items-center bg-slatebg" aria-hidden="true">
            <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: EASE }}
              className="flex flex-col items-center gap-3">
              <div className="p-3 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 shadow-[0_0_40px_rgba(99,102,241,0.35)]">
                <Shield className="w-7 h-7 text-indigo-300" />
              </div>
              <div className="font-bold tracking-tight text-white text-lg">SecureLoop</div>
              <motion.div className="h-0.5 w-32 rounded-full bg-indigo-500/80 origin-left"
                initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.55, ease: 'easeOut' }} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CursorGlow />

      {/* Collapsible console sidebar (expands on hover, drawer on mobile) */}
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} animate={!reduceMotion}>
        <SidebarBody className="justify-between gap-6">
          <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
            <ConsoleLogo />
            <nav aria-label="Primary" className="mt-7 flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => (
                <SidebarLink
                  key={item.id}
                  link={{
                    label: item.label,
                    icon: item.icon,
                    active: tab === item.id,
                    onClick: () => {
                      setTab(item.id);
                      setSidebarOpen(false);
                    },
                  }}
                />
              ))}
            </nav>
          </div>

          <div className="space-y-2 border-t border-borderdark px-1 pt-3">
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-emerald-400" title="Sandbox Isolation Active">
              <Activity className="h-3.5 w-3.5 shrink-0" />
              <SidebarLabel>Sandbox Isolation Active</SidebarLabel>
            </div>
            <div className="px-2 text-[11px] text-slate-500">
              <SidebarLabel>Git Snapshot Rollback Ready</SidebarLabel>
            </div>
            <div className="px-2 pb-1">
              <SidebarLabel>
                <DecryptedText text="SECURELOOP · CLOSED-LOOP REPAIR" className="font-mono text-[10px] text-slate-500" />
              </SidebarLabel>
            </div>
            <SidebarLink
              link={{
                label: 'Back to site',
                icon: <ArrowLeft className="h-[18px] w-[18px]" />,
                onClick: () => {
                  setTab('home');
                  window.scrollTo({ top: 0 });
                },
              }}
            />
          </div>
        </SidebarBody>
      </Sidebar>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="sticky top-0 z-30 bg-panel/70 backdrop-blur-xl border-b border-borderdark px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

        <AnimatePresence>
          {toast && (
            <motion.div key={toast} initial={{ opacity: 0, y: reduceMotion ? 0 : -8, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-indigo-950/70 backdrop-blur border border-indigo-500/40 text-xs text-indigo-200 flex items-center justify-between shadow-[0_8px_30px_-12px_rgba(99,102,241,0.5)]">
              <span>{toast}</span>
              <button onClick={() => setToast(null)} className="text-indigo-400 hover:text-white ml-4 transition-colors">
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div key={tab}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 14, filter: reduceMotion ? 'none' : 'blur(5px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -8, filter: reduceMotion ? 'none' : 'blur(5px)' }}
              transition={{ duration: 0.35, ease: EASE }}>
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
            <Suspense fallback={<div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">Loading attack chain graph…</div>}>
              <AttackChainView
                chains={chains}
                onFixFinding={(findingId) => {
                  setSelectedFindingId(findingId);
                  setTab('patches');
                }}
              />
            </Suspense>
          )}

          {tab === 'patches' && (
            <Suspense fallback={<div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">Loading patch review…</div>}>
              <PatchReviewView
                findings={findings}
                patches={patches}
                selectedFindingId={selectedFindingId}
                onSelectFinding={setSelectedFindingId}
                onGeneratePatch={handleGeneratePatch}
                onApplyAndVerify={handleApplyAndVerify}
                busy={busy}
              />
            </Suspense>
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
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="border-t border-borderdark px-6 py-4 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span><span className="text-slate-300 font-semibold">SecureLoop</span> — detect · patch · verify · roll back</span>
          <span className="font-mono">PHP + Node.js · Git snapshots · SHA-256 verified</span>
        </footer>
      </div>
    </div>
  );
}
