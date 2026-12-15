export interface Scan {
  id: string;
  target_name: string;
  target_key: string | null;
  target_url: string;
  scan_depth: string;
  status: string;
  sandbox_dir: string | null;
  sandbox_mode: string;
  snapshot_commit: string | null;
  snapshot_hash: string | null;
  summary: {
    total_findings?: number;
    attack_chains?: number;
    severity_counts?: Record<string, number>;
  };
  tool_status: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface Finding {
  id: string;
  scan_id: string;
  title: string;
  vuln_type: string;
  cwe: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  layer: 'frontend_js' | 'backend_api' | 'cloud_infra';
  language: string;
  file_path: string;
  line_number: number;
  code_snippet: string;
  endpoint: string | null;
  evidence: string;
  attack_payload: Record<string, unknown> | null;
  chain_id: string | null;
  status: 'Detected' | 'Patch Generated' | 'Applied' | 'Verifying' | 'Verified' | 'Rolled Back';
  created_at: string;
}

export interface AttackChain {
  id: string;
  scan_id: string;
  name: string;
  severity: string;
  nodes: Array<{
    id: string;
    position: { x: number; y: number };
    data: {
      label: string;
      layer: string;
      severity: string;
      cwe: string;
      file_path: string;
      endpoint: string;
      role: string;
      status: string;
    };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    label: string;
    animated?: boolean;
  }>;
  remediation_plan: {
    root_finding_id?: string;
    chokepoint_finding_id?: string;
    strategy?: string;
    steps?: Array<{
      priority: number;
      finding_id: string;
      layer: string;
      action: string;
      breaks_links: number;
    }>;
  };
  created_at: string;
}

export interface Patch {
  id: string;
  scan_id: string;
  finding_id: string;
  file_path: string;
  original_code: string;
  patched_code: string;
  unified_diff: string;
  explanation: string;
  generation_source: string;
  model_name: string;
  confidence_score: number;
  retries_used: number;
  validation_report: {
    passed?: boolean;
    confidence_score?: number;
    failure_summary?: string;
    syntax_check?: { passed: boolean; tool: string; detail: string };
    static_analysis?: { passed: boolean; tool: string; issues: string[] };
    counterexample_tests?: {
      passed: boolean;
      cases: Array<{
        name: string;
        kind: string;
        executed: boolean;
        mode: string;
        passed: boolean;
        detail: string;
      }>;
    };
    differential_check?: {
      passed: boolean;
      mode: string;
      corpus_size: number;
      detail: string;
      baseline_vs_patched?: Array<{ case: string; pre_status: number | null; post_status: number | null }>;
    };
  };
  status: string;
  created_at: string;
}

export interface VerificationRun {
  id: string;
  scan_id: string;
  finding_id: string;
  patch_id: string;
  state: 'Verified' | 'Rolled Back' | 'Verifying';
  timeline: Array<{ state: string; timestamp: string; detail: string }>;
  attack_replay: {
    passed: boolean;
    mode?: string;
    url?: string;
    status_code?: number;
    payload?: Record<string, unknown>;
    detail: string;
  };
  functional_tests: {
    passed: boolean;
    runner?: string;
    exit_code?: number;
    output: string;
  };
  regression_scan: {
    passed: boolean;
    detail: string;
  };
  rollback_performed: boolean;
  rollback_reason: string | null;
  pre_patch_hash: string | null;
  post_rollback_hash: string | null;
  duration_ms: number;
  created_at: string;
}

export interface AuditLog {
  id: number;
  scan_id: string | null;
  finding_id: string | null;
  patch_id: string | null;
  event_type: string;
  source: string;
  status: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DashboardData {
  total_scans: number;
  total_findings: number;
  total_chains: number;
  verified_repairs: number;
  rolled_back_repairs: number;
  repair_success_rate: number;
  avg_verification_ms: number;
  severity_counts: Record<string, number>;
  status_counts: Record<string, number>;
  recent_scans: Scan[];
}

export interface BundledTarget {
  key: string;
  name: string;
  language: string;
  description: string;
  default_url: string;
  vulnerability_classes: string[];
}
