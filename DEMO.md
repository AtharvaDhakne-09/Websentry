# SecureLoop End-to-End Demo Script

Follow this walkthrough after starting the stack with `docker compose up --build` (or running backend + frontend locally).

## Step 1: Launch One-Click Demo Scan
1. Open `http://localhost:3000`.
2. On the **Dashboard**, click **"Run Demo Scan (PHP)"**.
3. Wait ~2–3 seconds as the live WebSocket pipeline creates a Git-snapshotted sandbox of `ShopSecure Demo (PHP)`, scans all 3 layers (Frontend JS, Backend PHP API, Cloud/Infra Config), builds the Attack Chain Graph, and automatically patches + verifies the primary SQL Injection finding.

## Step 2: Inspect Cross-Layer Findings
1. Open **Scan Results** in the left navigation.
2. Observe ≥7 grouped findings across `critical`, `high`, and `medium` severities, including:
   - `SQL Injection via String Concatenation` (`CWE-89`, `public/products.php`) — status: **Verified**
   - `Reflected Cross-Site Scripting (XSS)` (`CWE-79`, `public/search.php`)
   - `OS Command Injection` (`CWE-78`, `public/diagnostics.php`)
   - `Arbitrary File Read / Path Traversal` (`CWE-22`, `public/download.php`)
   - `Insecure Deserialization` (`CWE-502`, `public/session.php`)
   - `Frontend JS Bundle Leaks Secret` (`CWE-798`, `public/app.js`)
   - `Missing Authentication & IDOR on Orders API Route` (`CWE-306`, `public/api_orders.php`)
   - `Exposed Cloud Metadata Endpoint (IMDSv1)` (`CWE-918`, `infra/cloud-config.json`)

## Step 3: Explore the Cross-Stack Attack Chain
1. Open **Attack Chain Graph**.
2. Inspect the interactive React Flow graph showing:
   `Frontend JS (public/app.js leaks sl_live_... key)` → `Backend API (public/api_orders.php IDOR)` → `Cloud Infra (IMDSv1 / metadata proxy)`.
3. Review the **Chain-Level Remediation Plan** on the right showing how fixing Priority #1/#2 breaks downstream chain edges.

## Step 4: Inspect Dual-Validated Patch & Apply Another Fix
1. Open **Verification Timeline** to review the auto-repaired SQLi finding (`Detected → Patch Generated → Applied → Verifying → Verified`), including Attack Replay, `php tests/run_tests.php` functional pass, and Regression Scan pass.
2. Go to **Scan Results** → click **"Generate Patch"** on `Reflected Cross-Site Scripting (XSS)`.
3. In **Patch Review**, examine the Monaco side-by-side diff (`htmlspecialchars(...)`), confidence score (`100%`), and the 4-part Dual Validation Report (Syntax `php -l`, Static Analysis, Counterexample Tests, Differential Check).
4. Click **"Apply & Verify in Sandbox"** → confirm the state transitions to **Verified**.

## Step 5: Demonstrate Hallucination / Broken Patch Rollback
1. In **Patch Review**, select `OS Command Injection` (or `Path Traversal`).
2. Check **"Simulate Bad Patch (Demo Rollback)"**.
3. Click **"Generate Patch"** — observe the validator flags the broken patch with a low confidence score and failing static/counterexample checks.
4. Click **"Apply & Verify in Sandbox"**.
5. In **Verification Timeline**, observe:
   - State machine finishes at **Rolled Back**.
   - Exact rollback reason (functional test / attack replay failure).
   - **Pre-Patch SHA-256** and **Post-Rollback SHA-256** match identically, proving the sandbox was restored to its exact pre-patch Git snapshot.

## Step 6: Inspect & Export Audit Trail
1. Open **Audit Trail** to review every timestamped `scan_event`, `patch_attempt` / `llm_call`, `validation_step`, `apply_patch`, `verification`, and `rollback` event.
2. Click **"Export JSON"** to download `secureloop-audit-trail.json`.
