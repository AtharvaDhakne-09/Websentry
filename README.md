# SecureLoop

> **An end-to-end automatic repair system for web application vulnerabilities with repair-effect verification and LLM hallucination suppression — focused on PHP + Node.js web apps as the vertical scenario.**

SecureLoop is a runnable full-stack security automation platform that detects web vulnerabilities across frontend JS bundles, backend APIs, and cloud/infrastructure configurations, links them into interactive attack chains, synthesizes code-level unified-diff patches, suppresses LLM hallucinations via 4-stage dual validation, verifies repairs against a live sandboxed target (attack replay + functional test suite + regression scan), and automatically rolls back via Git snapshots on failure.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Frontend (React 18 + Vite + TypeScript + Tailwind + React Flow + Monaco)│
│  Dashboard · New Scan · Findings · Attack Chain Graph · Patch Review ·   │
│  Verification Timeline · Audit Trail · Bundled Targets                  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ REST + WebSocket (/ws/scans/{id})
┌────────────────────────────────────▼────────────────────────────────────┐
│  Orchestrator API (Python FastAPI + Async SQLite/SQLAlchemy)            │
│  Scan Queue · State Machine · Audit Logger · WebSocket Broadcaster      │
└──┬──────────────────┬──────────────────┬──────────────────┬─────────────┘
   │                  │                  │                  │
┌──▼──────────┐ ┌─────▼────────┐ ┌───────▼─────────┐ ┌─────▼─────────────┐
│ Scanner     │ │ Correlator   │ │ Patch Generator │ │ Repair Verifier   │
│ SAST/Semgrep│ │ 3-Layer      │ │ LLM + Template  │ │ 1. Attack Replay  │
│ JS Bundle   │ │ Attack Chain │ │ + 4-Stage Dual  │ │ 2. Functional Test│
│ Infra + DAST│ │ Graph + Plan │ │ Validation Loop │ │ 3. Regression Scan│
└──┬──────────┘ └─────┬────────┘ └───────┬─────────┘ └─────┬─────────────┘
   │                  │                  │                 │
┌──▼──────────────────▼──────────────────▼─────────────────▼─────────────┐
│  Sandbox Runner & Git Snapshot Rollback Manager                         │
│  Isolated Sandbox Copies · Git Commits · SHA-256 Tree Hash Verification │
│  Bundled Targets: ShopSecure (PHP 8.2) & NodePulse (Node.js/Express)    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Quick Start (One-Command Docker Compose Demo)

1. **Start the entire stack** (Frontend, FastAPI Backend, ShopSecure PHP Target, NodePulse Node.js Target):
   ```bash
   docker compose up --build
   ```
2. **Open the UI**:
   Navigate to `http://localhost:3000`.
3. **Run the Demo**:
   Click **"Run Demo Scan (PHP)"** on the Dashboard (or visit **Bundled Targets**).
   - Scans the isolated sandbox copy of `vuln-php` (`http://vuln-php:8080`).
   - Detects SQLi, XSS, Command Injection, Path Traversal, Insecure Deserialization, Hardcoded Secrets, JS Bundle Key Leak, Missing Auth/IDOR, and Cloud Metadata/CORS issues.
   - Builds the interactive multi-layer **Attack Chain Graph** (`frontend_js` → `backend_api` → `cloud_infra`).
   - Automatically generates, dual-validates, applies, and verifies a code-level SQLi patch (`Verified`).
   - Switch to **Patch Review**, toggle **"Simulate Bad Patch"**, generate & click **"Apply & Verify in Sandbox"** to watch automatic **Git Rollback** with exact SHA-256 hash restoration.

### Optional LLM Configuration
Copy `.env.example` to `.env` and set `SECURELOOP_LLM_API_KEY` (`openai` or `anthropic`) to use live LLM patch synthesis. When omitted, SecureLoop automatically uses deterministic rule-based patch templates and labels patches `"template-generated"` in both the UI and Audit Trail.

### Local Development & Running Tests (without Docker)
```bash
# 1. Install target dependencies
cd targets/vuln-node && npm install && npm test && cd ../..

# 2. Install & test backend
cd backend
pip install -r requirements.txt
pytest -v

# 3. Run backend + frontend in dev mode
uvicorn app.main:app --reload --port 8000
# In another terminal:
cd frontend && npm install && npm run dev
```

---

## Implementation of the 5 Core Novelty Requirements

See [NOVELTY.md](./NOVELTY.md) for exact file and function pointers.

1. **Closed-Loop Automatic Code-Level Repair**: Generates unified diffs (`difflib.unified_diff`) for PHP and Node.js across all 7 CWEs (SQLi, XSS, Command Injection, Path Traversal, Insecure Deserialization, Hardcoded Secrets, Missing Auth/IDOR) inside isolated sandboxed copies (`backend/app/engines/patch_generator.py`, `backend/app/engines/sandbox_manager.py`).
2. **Cross-Stack Correlation / Attack Chain Builder**: Scans frontend JS bundles, backend APIs, and cloud/infra configs, linking them into React Flow graphs with root-link remediation plans (`backend/app/engines/correlator.py`, `frontend/src/components/AttackChainView.tsx`).
3. **Repair Effect Verification Closed-Loop**: Executes a 3-part live verification loop (exact original payload Attack Replay, target Functional Test Suite, and Regression Scan), driving state transitions `Detected → Patch Generated → Applied → Verifying → Verified / Rolled Back` with Git + SHA-256 rollback on failure (`backend/app/engines/verifier.py`, `backend/app/engines/sandbox_manager.py`).
4. **LLM Hallucination Suppression**: Runs every candidate patch through syntax check (`php -l` / `node --check`), static security analysis (Semgrep + built-in rules), executed positive/negative counterexample tests, and differential corpus checks, retrying with failure feedback up to `N` times and logging every step to the Audit Trail (`backend/app/engines/validator.py`, `backend/app/main.py`).
5. **Vertical Focus & Bundled Targets**: Ships with `targets/vuln-php` (ShopSecure PHP 8.2 + SQLite) and `targets/vuln-node` (NodePulse Express + `node:sqlite`), plus rate-limited arbitrary URL scanning.

---

## What's Real vs. Simplified

- **Real**:
  - Real vulnerable PHP and Node.js applications backed by real SQLite databases (`SQLite3` and `node:sqlite`), real filesystem reads, real shell commands, and real HTTP endpoints.
  - Real rate-limited async HTTP DAST probes (`httpx`), JS bundle secret/endpoint extraction, and infra config analysis.
  - Real Semgrep rule execution (`backend/semgrep_rules/secureloop-rules.yml`) when `semgrep` is installed, paired with real AST/pattern rules.
  - Real syntax checks (`php -l`, `node --check`), real isolated sandbox counterexample execution, real `git` snapshot commits, and deterministic SHA-256 file-tree hash verification on rollback.
  - Real functional test suites (`targets/vuln-php/tests/run_tests.php`, `targets/vuln-node/tests/app.test.js`) executed against the live patched target.
  - Real SQLite persistence (`backend/app/models.py`), WebSocket progress streaming (`backend/app/ws_manager.py`), React Flow graph, and Monaco `DiffEditor`.
- **Simplified**:
  - **Custom DAST vs. full OWASP ZAP**: Uses a focused, rate-limited async `httpx` probe engine tailored to the 7 target CWEs instead of bundling a heavy ZAP daemon container, keeping `docker compose up` fast and deterministic.
  - **Cloud metadata (`IMDSv1`)**: The target apps simulate a `/metadata_proxy.php` and `/api/admin/cloud-proxy` endpoint plus `infra/cloud-config.json` rather than provisioning live AWS EC2 instances.
  - **In-process job runner**: Uses FastAPI `asyncio.create_task` instead of an external Redis + Celery broker to minimize moving parts while still preserving async non-blocking scans and WebSocket updates.
