import asyncio
import sys
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

# Ensure backend/ is on sys.path when invoked from repo root or backend/
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings
from app.database import init_db
from app.engines.sandbox_manager import sandbox_manager
from app.main import app


@pytest.mark.asyncio
async def test_e2e_closed_loop_detect_patch_verify_and_rollback(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """
    End-to-end closed-loop proof:
    1. Scan bundled vuln-node target in isolated git-snapshotted sandbox with live Express server.
    2. Verify >=3 findings (including SQLi & XSS) and multi-layer attack chain (JS -> API -> Cloud/Infra).
    3. Generate & dual-validate patch for SQLi -> Apply & Verify -> Assert Attack Replay + Functional Tests + Regression Scan pass -> Verified.
    4. Generate deliberately broken patch (simulate_bad_patch=True) -> Apply & Verify -> Assert failure -> Git Rollback -> pre_patch_hash == post_rollback_hash -> Rolled Back.
    5. Verify Audit Trail logged every step.
    """
    monkeypatch.setattr(settings, "SANDBOX_BASE_DIR", str(tmp_path / "sandboxes"))
    monkeypatch.setattr(settings, "VULN_NODE_URL", "http://127.0.0.1:59991")  # force ephemeral sandbox server
    monkeypatch.setattr(settings, "VULN_PHP_URL", "http://127.0.0.1:59992")

    await init_db()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        # 1. Start scan on bundled vuln-node target
        resp = await client.post("/api/scans", json={"target_key": "vuln-node", "scan_depth": "standard"})
        assert resp.status_code == 200
        scan = resp.json()
        scan_id = scan["id"]

        try:
            # Wait for background scan task to complete
            for _ in range(60):
                await asyncio.sleep(0.25)
                s_resp = await client.get(f"/api/scans/{scan_id}")
                assert s_resp.status_code == 200
                scan_data = s_resp.json()
                if scan_data["status"] in {"completed", "failed"}:
                    break
            assert scan_data["status"] == "completed", f"Scan failed: {scan_data.get('error_message')}"

            # 2. Verify findings >= 3 including SQLi + XSS + multi-layer chain
            f_resp = await client.get(f"/api/scans/{scan_id}/findings")
            assert f_resp.status_code == 200
            findings = f_resp.json()
            assert len(findings) >= 3
            vuln_types = {f["vuln_type"] for f in findings}
            assert "sql_injection" in vuln_types
            assert "xss" in vuln_types

            c_resp = await client.get(f"/api/scans/{scan_id}/chains")
            assert c_resp.status_code == 200
            chains = c_resp.json()
            assert len(chains) >= 1
            layers_in_chain = {n["data"]["layer"] for n in chains[0]["nodes"]}
            assert "frontend_js" in layers_in_chain
            assert "backend_api" in layers_in_chain

            # 3. Closed-loop SQLi patch -> dual-validate -> apply & verify
            sqli = next(f for f in findings if f["vuln_type"] == "sql_injection")
            p_resp = await client.post(
                f"/api/findings/{sqli['id']}/patch",
                json={"simulate_bad_patch": False, "max_retries": 3},
            )
            assert p_resp.status_code == 200
            patch = p_resp.json()
            assert patch["unified_diff"]
            assert patch["validation_report"]["passed"] is True
            assert patch["validation_report"]["syntax_check"]["passed"] is True
            assert patch["validation_report"]["static_analysis"]["passed"] is True
            assert patch["validation_report"]["counterexample_tests"]["passed"] is True
            assert patch["validation_report"]["differential_check"]["passed"] is True

            v_resp = await client.post(f"/api/findings/{sqli['id']}/verify", json={"patch_id": patch["id"]})
            assert v_resp.status_code == 200
            ver = v_resp.json()
            assert ver["state"] == "Verified", f"Expected Verified, got {ver}"
            assert ver["attack_replay"]["passed"] is True
            assert ver["functional_tests"]["passed"] is True
            assert ver["regression_scan"]["passed"] is True
            assert ver["rollback_performed"] is False

            # 4. Simulate bad patch -> Apply & Verify -> Assert automatic git rollback + exact hash match
            xss = next(f for f in findings if f["vuln_type"] == "xss")
            bad_p_resp = await client.post(
                f"/api/findings/{xss['id']}/patch",
                json={"simulate_bad_patch": True, "max_retries": 1},
            )
            assert bad_p_resp.status_code == 200
            bad_patch = bad_p_resp.json()
            assert bad_patch["generation_source"] == "simulated-bad"

            bad_v_resp = await client.post(f"/api/findings/{xss['id']}/verify", json={"patch_id": bad_patch["id"]})
            assert bad_v_resp.status_code == 200
            bad_ver = bad_v_resp.json()
            assert bad_ver["state"] == "Rolled Back"
            assert bad_ver["rollback_performed"] is True
            assert bad_ver["rollback_reason"]
            assert bad_ver["pre_patch_hash"]
            assert bad_ver["post_rollback_hash"] == bad_ver["pre_patch_hash"]

            # 5. Audit trail contains all key lifecycle events
            a_resp = await client.get(f"/api/audit-logs?scan_id={scan_id}")
            assert a_resp.status_code == 200
            event_types = {row["event_type"] for row in a_resp.json()}
            assert {"scan_event", "patch_attempt", "validation_step", "apply_patch", "verification", "rollback"}.issubset(
                event_types
            )
        finally:
            sandbox_manager.stop_ephemeral_server(scan_id)


@pytest.mark.asyncio
async def test_vuln_php_scan_findings_and_chain(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Verify scanning bundled vuln-php target produces >=3 findings (SQLi + XSS) and multi-layer chain."""
    monkeypatch.setattr(settings, "SANDBOX_BASE_DIR", str(tmp_path / "sandboxes_php"))
    monkeypatch.setattr(settings, "VULN_PHP_URL", "http://127.0.0.1:59993")

    await init_db()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post("/api/scans", json={"target_key": "vuln-php", "scan_depth": "standard"})
        assert resp.status_code == 200
        scan_id = resp.json()["id"]

        for _ in range(40):
            await asyncio.sleep(0.2)
            s = (await client.get(f"/api/scans/{scan_id}")).json()
            if s["status"] in {"completed", "failed"}:
                break
        assert s["status"] == "completed"

        findings = (await client.get(f"/api/scans/{scan_id}/findings")).json()
        assert len(findings) >= 3
        vtypes = {f["vuln_type"] for f in findings}
        assert "sql_injection" in vtypes
        assert "xss" in vtypes

        chains = (await client.get(f"/api/scans/{scan_id}/chains")).json()
        assert len(chains) >= 1
        layers = {n["data"]["layer"] for n in chains[0]["nodes"]}
        assert {"frontend_js", "backend_api", "cloud_infra"}.issubset(layers)
