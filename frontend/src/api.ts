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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<Record<string, unknown>>('/api/health'),
  dashboard: () => request<DashboardData>('/api/dashboard'),
  targets: () => request<BundledTarget[]>('/api/targets'),
  listScans: () => request<Scan[]>('/api/scans'),
  getScan: (id: string) => request<Scan>(`/api/scans/${id}`),
  createScan: (body: { target_key?: string; target_url?: string; scan_depth: string }) =>
    request<Scan>('/api/scans', { method: 'POST', body: JSON.stringify(body) }),
  runDemoScan: (targetKey = 'vuln-php', autoRepair = true) =>
    request<Scan>(`/api/demo/run?target_key=${encodeURIComponent(targetKey)}&auto_repair=${autoRepair}`, {
      method: 'POST',
    }),
  listFindings: (scanId?: string) =>
    request<Finding[]>(scanId ? `/api/scans/${scanId}/findings` : '/api/findings'),
  listChains: (scanId?: string) =>
    request<AttackChain[]>(scanId ? `/api/scans/${scanId}/chains` : '/api/chains'),
  listPatches: (scanId?: string) =>
    request<Patch[]>(scanId ? `/api/patches?scan_id=${encodeURIComponent(scanId)}` : '/api/patches'),
  generatePatch: (findingId: string, simulateBadPatch = false, maxRetries = 3) =>
    request<Patch>(`/api/findings/${findingId}/patch`, {
      method: 'POST',
      body: JSON.stringify({ simulate_bad_patch: simulateBadPatch, max_retries: maxRetries }),
    }),
  verifyFinding: (findingId: string, patchId?: string) =>
    request<VerificationRun>(`/api/findings/${findingId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ patch_id: patchId || null }),
    }),
  listVerifications: (scanId?: string) =>
    request<VerificationRun[]>(
      scanId ? `/api/verifications?scan_id=${encodeURIComponent(scanId)}` : '/api/verifications'
    ),
  listAuditLogs: (scanId?: string, eventType?: string) => {
    const params = new URLSearchParams();
    if (scanId) params.set('scan_id', scanId);
    if (eventType) params.set('event_type', eventType);
    const qs = params.toString();
    return request<AuditLog[]>(`/api/audit-logs${qs ? `?${qs}` : ''}`);
  },
};
