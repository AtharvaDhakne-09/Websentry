import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx

from app.engines.sandbox_manager import sandbox_manager
from app.engines.validator import validator


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class RepairVerifier:
    """Executes the 3-part Repair Effect Verification loop and rolls back via git on any failure."""

    async def apply_and_verify(
        self,
        scan: dict[str, Any],
        finding: dict[str, Any],
        patch: dict[str, Any],
    ) -> dict[str, Any]:
        started = time.perf_counter()
        sandbox_dir = scan["sandbox_dir"]
        target_key = scan.get("target_key")
        target_url = scan.get("target_url")
        scan_id = scan["id"]

        timeline: list[dict[str, Any]] = [
            {"state": "Detected", "timestamp": str(finding.get("created_at", _now_iso())), "detail": finding["title"]},
            {
                "state": "Patch Generated",
                "timestamp": str(patch.get("created_at", _now_iso())),
                "detail": f"{patch['generation_source']} (confidence {patch['confidence_score']})",
            },
        ]

        # 1. Pre-patch git snapshot + SHA-256 tree hash
        snapshot_commit, pre_patch_hash = sandbox_manager.snapshot_for_patch(sandbox_dir)

        # 2. Apply patch to sandboxed copy (never original)
        sandbox_manager.apply_patch_to_sandbox(
            sandbox_dir=sandbox_dir,
            rel_file_path=patch["file_path"],
            patched_content=patch["patched_code"],
            target_key=target_key,
            scan_id=scan_id,
        )
        timeline.append(
            {
                "state": "Applied",
                "timestamp": _now_iso(),
                "detail": f"Applied diff to sandbox `{patch['file_path']}` (snapshot {snapshot_commit[:8]})",
            }
        )
        timeline.append(
            {
                "state": "Verifying",
                "timestamp": _now_iso(),
                "detail": "Running 3-part verification: Attack Replay, Functional Test Suite, Regression Scan",
            }
        )

        # 3. Three-part verification
        attack_replay = await self._run_attack_replay(finding, patch, sandbox_dir, target_url)
        functional_tests = sandbox_manager.run_functional_tests(sandbox_dir, target_key, target_url)
        regression_scan = self._run_regression_scan(finding, patch, sandbox_dir)

        failures: list[str] = []
        if not attack_replay["passed"]:
            failures.append(f"Attack Replay failed: {attack_replay['detail']}")
        if not functional_tests["passed"]:
            failures.append(f"Functional Test Suite failed: {functional_tests['output'][:300]}")
        if not regression_scan["passed"]:
            failures.append(f"Regression Scan failed: {regression_scan['detail']}")

        duration_ms = int((time.perf_counter() - started) * 1000)

        if not failures:
            timeline.append(
                {
                    "state": "Verified",
                    "timestamp": _now_iso(),
                    "detail": "Attack neutralized, functional tests green, zero regressions.",
                }
            )
            return {
                "state": "Verified",
                "timeline": timeline,
                "attack_replay": attack_replay,
                "functional_tests": functional_tests,
                "regression_scan": regression_scan,
                "rollback_performed": False,
                "rollback_reason": None,
                "pre_patch_hash": pre_patch_hash,
                "post_rollback_hash": None,
                "duration_ms": duration_ms,
            }

        # 4. Rollback automatically on failure and verify hash match
        rollback_reason = " | ".join(failures)
        rb = sandbox_manager.rollback(
            sandbox_dir=sandbox_dir,
            snapshot_commit=snapshot_commit,
            expected_hash=pre_patch_hash,
            target_key=target_key,
            scan_id=scan_id,
        )
        timeline.append(
            {
                "state": "Rolled Back",
                "timestamp": _now_iso(),
                "detail": f"Restored snapshot {snapshot_commit[:8]} (hash verified={rb.success}). Reason: {rollback_reason}",
            }
        )

        return {
            "state": "Rolled Back",
            "timeline": timeline,
            "attack_replay": attack_replay,
            "functional_tests": functional_tests,
            "regression_scan": regression_scan,
            "rollback_performed": True,
            "rollback_reason": rollback_reason,
            "pre_patch_hash": rb.pre_patch_hash,
            "post_rollback_hash": rb.post_rollback_hash,
            "duration_ms": int((time.perf_counter() - started) * 1000),
        }

    async def _run_attack_replay(
        self,
        finding: dict[str, Any],
        patch: dict[str, Any],
        sandbox_dir: str,
        target_url: str | None,
    ) -> dict[str, Any]:
        payload = finding.get("attack_payload")
        if not payload or not target_url:
            # Verify file-level indicator removed for static-only findings
            fpath = Path(sandbox_dir) / patch["file_path"]
            content = fpath.read_text(encoding="utf-8", errors="ignore") if fpath.exists() else ""
            indicator = (payload or {}).get("exploit_indicator", "")
            still_vulnerable = bool(indicator and indicator in content)
            return {
                "passed": not still_vulnerable,
                "mode": "sandbox-artifact-replay",
                "payload": payload,
                "detail": "Exploit indicator no longer present in patched artifact."
                if not still_vulnerable
                else f"Exploit indicator `{indicator}` still present.",
            }

        method = payload.get("method", "GET")
        path = payload.get("path", "/")
        url = urljoin(target_url.rstrip("/") + "/", path.lstrip("/"))
        indicator = payload.get("exploit_indicator", "")

        try:
            async with httpx.AsyncClient(timeout=6.0, trust_env=False) as client:
                if method == "POST":
                    resp = await client.post(url, json=payload.get("json"), data=payload.get("data"))
                else:
                    resp = await client.get(url, params=payload.get("params"), headers=payload.get("headers"))

            if resp.status_code >= 500:
                return {
                    "passed": False,
                    "mode": "live-http-replay",
                    "url": url,
                    "status_code": resp.status_code,
                    "payload": payload,
                    "detail": f"Patched endpoint crashed with HTTP {resp.status_code} during attack replay.",
                }

            if finding["vuln_type"] == "missing_auth":
                passed = resp.status_code == 401 and indicator not in resp.text
                return {
                    "passed": passed,
                    "mode": "live-http-replay",
                    "url": url,
                    "status_code": resp.status_code,
                    "payload": payload,
                    "detail": "Unauthenticated replay rejected with HTTP 401."
                    if passed
                    else f"Expected HTTP 401 without credentials; got HTTP {resp.status_code}.",
                }

            exploited = bool(indicator and indicator in resp.text)
            return {
                "passed": not exploited,
                "mode": "live-http-replay",
                "url": url,
                "status_code": resp.status_code,
                "payload": payload,
                "response_snippet": resp.text[:200],
                "detail": f"Original exploit payload neutralized (HTTP {resp.status_code}, indicator `{indicator}` absent)."
                if not exploited
                else f"Original exploit payload STILL succeeded (`{indicator}` found in HTTP {resp.status_code} response)!",
            }
        except Exception as exc:
            return {
                "passed": False,
                "mode": "live-http-replay",
                "url": url,
                "payload": payload,
                "detail": f"Target HTTP error during attack replay: {exc}",
            }

    def _run_regression_scan(self, finding: dict[str, Any], patch: dict[str, Any], sandbox_dir: str) -> dict[str, Any]:
        fpath = Path(sandbox_dir) / patch["file_path"]
        if not fpath.exists():
            return {"passed": False, "detail": f"Patched file missing: {patch['file_path']}"}
        content = fpath.read_text(encoding="utf-8", errors="ignore")
        syntax = validator.run_syntax_check(patch["file_path"], content, finding["language"])
        static = validator.run_static_analysis(finding, content)
        passed = syntax["passed"] and static["passed"]
        details = []
        if not syntax["passed"]:
            details.append(syntax["detail"])
        if not static["passed"]:
            details.extend(static["issues"])
        return {
            "passed": passed,
            "syntax": syntax,
            "static": static,
            "detail": "Regression scan clean: syntax valid and zero vulnerability patterns remaining."
            if passed
            else "; ".join(details),
        }


verifier = RepairVerifier()
