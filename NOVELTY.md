# SecureLoop Novelty Architecture Mapping

This document maps each of the 5 core novelty requirements directly to the implementing files, classes, and functions in the codebase.

---

## 1. Closed-Loop Automatic Code-Level Repair
- **Patch Synthesis (LLM + Rule-Based Template Engine)**:
  - `backend/app/engines/patch_generator.py` → `PatchGenerator.generate_patch()`, `_call_llm()`, `_generate_template_patch()`, `make_unified_diff()`
  - Supports all 7 vulnerability classes in **PHP** and **Node.js/Express**:
    - SQL Injection (`CWE-89`) → parameterized `SQLite3::prepare` / `db.prepare(...).all(role)`
    - Reflected XSS (`CWE-79`) → `htmlspecialchars(..., ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')` / `escapeHtml()`
    - Command Injection (`CWE-78`) → regex allowlist + `escapeshellarg()` / `execFile()`
    - Path Traversal (`CWE-22`) → `basename()` + `realpath()` / `path.resolve()` prefix containment
    - Insecure Deserialization (`CWE-502`) → `json_decode(..., true)` / `JSON.parse()`
    - Hardcoded Secrets (`CWE-798`) → `getenv()` / `process.env` and JS bundle secret removal
    - Missing Auth / IDOR (`CWE-306`) → fail-closed Bearer token check with `hash_equals()` / `crypto.timingSafeEqual()` returning HTTP `401`
- **Sandboxed Patch Application**:
  - `backend/app/engines/sandbox_manager.py` → `SandboxManager.prepare_sandbox()`, `SandboxManager.apply_patch_to_sandbox()`
  - Copies targets into isolated sandbox directories; never modifies `targets/`.
- **Side-by-Side Diff Review UI**:
  - `frontend/src/components/PatchReviewView.tsx` → Monaco `DiffEditor` rendering `original_code` vs. `patched_code`.

---

## 2. Cross-Stack Correlation / Attack Chain Builder
- **3-Layer Detection**:
  - Frontend JS Bundle Analysis: `backend/app/engines/scanner.py` → `SecurityScanner._analyze_local_js_bundles()`, `_run_live_dast()` (script tag discovery + secret/endpoint extraction)
  - Backend API Analysis: `backend/app/engines/scanner.py` → `SecurityScanner._run_semgrep()`, `_run_builtin_sast()`, `_build_dast_probes()`
  - Cloud / Infra Config Analysis: `backend/app/engines/scanner.py` → `SecurityScanner._analyze_local_infra()`
- **Graph Correlation & Root-Link Remediation Plan**:
  - `backend/app/engines/correlator.py` → `AttackChainCorrelator.correlate()`
  - Links `frontend_js` (leaked key) → `backend_api` (missing auth / IDOR / SQLi) → `cloud_infra` (IMDSv1 metadata proxy / wildcard CORS) and generates prioritized chain-breaking remediation steps.
- **Interactive Graph Visualization**:
  - `frontend/src/components/AttackChainView.tsx` → `@xyflow/react` `<ReactFlow>` graph + Chain-Level Remediation Plan panel.

---

## 3. Repair Effect Verification Closed-Loop
- **State Machine**:
  - Tracked in `backend/app/models.py` (`Finding.status`, `VerificationRun.state`) and driven in `backend/app/main.py` (`_apply_and_verify_internal()`) + `backend/app/engines/verifier.py`:
    `Detected` → `Patch Generated` → `Applied` → `Verifying` → `Verified` | `Rolled Back`
- **Three-Part Verification**:
  - `backend/app/engines/verifier.py` → `RepairVerifier.apply_and_verify()`
    1. **Attack Replay**: `RepairVerifier._run_attack_replay()` re-sends the exact `attack_payload` captured during detection against the live patched sandbox target.
    2. **Functional Test Suite**: `SandboxManager.run_functional_tests()` runs `targets/vuln-php/tests/run_tests.php` or `targets/vuln-node/tests/app.test.js`.
    3. **Regression Scan**: `RepairVerifier._run_regression_scan()` runs syntax + static security checks across the patched file.
- **Git Snapshot & Hash-Verified Rollback**:
  - `backend/app/engines/sandbox_manager.py` → `SandboxManager.snapshot_for_patch()`, `compute_tree_hash()`, `SandboxManager.rollback()`
  - Restores exact pre-patch git commit and asserts `post_rollback_hash == pre_patch_hash`.
- **Verification Timeline UI**:
  - `frontend/src/components/VerificationTimelineView.tsx`

---

## 4. LLM Hallucination Suppression (Patch + Counterexample Dual Validation)
- **4-Stage Dual Validation Pipeline**:
  - `backend/app/engines/validator.py` → `PatchValidator.validate_patch()`
    1. **Syntax / Parse Check**: `PatchValidator.run_syntax_check()` (`php -l`, `node --check`, `json.loads`)
    2. **Static Security Analysis**: `PatchValidator.run_static_analysis()` (Semgrep CLI + custom per-CWE invariant checks)
    3. **Counterexample Generation & Execution**: `PatchValidator.generate_counterexamples()`, `execute_counterexamples_and_diff()` — spins up an isolated temporary sandbox to execute concrete negative (exploit) and positive (functional) HTTP test cases.
    4. **Differential Check**: compares baseline pre-patch responses vs. patched responses on the corpus.
- **Retry Loop & Confidence Scoring**:
  - `backend/app/main.py` → `_generate_and_validate_patch_internal()` retries up to `max_retries` passing `val_report["failure_summary"]` as feedback and computes `confidence_score`.
- **Audit Trail & Export**:
  - `backend/app/models.py` (`AuditLog`), `backend/app/main.py` (`_log_audit()`, `/api/audit-logs`, `/api/audit-logs/export`), `frontend/src/components/AuditTrailView.tsx`.

---

## 5. Vertical Focus & Bundled Targets
- **Bundled PHP Target**: `targets/vuln-php/` (`public/products.php`, `public/search.php`, `public/diagnostics.php`, `public/download.php`, `public/session.php`, `public/api_orders.php`, `public/app.js`, `src/config.php`, `infra/cloud-config.json`, `infra/nginx.conf`, `tests/run_tests.php`)
- **Bundled Node.js/Express Target**: `targets/vuln-node/` (`server.js`, `routes/users.js`, `routes/profile.js`, `routes/tools.js`, `routes/files.js`, `routes/import.js`, `routes/admin.js`, `public/bundle.js`, `config/secrets.js`, `infra/cloud-config.json`, `tests/app.test.js`)
- **Custom URL Support + Guardrails**: `backend/app/main.py` (`_validate_custom_url()`, `ALLOW_ARBITRARY_URLS`), `backend/app/engines/scanner.py` (`MAX_DAST_RPS` rate-limiting).
