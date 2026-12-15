import asyncio
import json
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import AsyncSessionLocal, get_db, init_db
from app.engines.correlator import correlator
from app.engines.patch_generator import patch_generator
from app.engines.sandbox_manager import sandbox_manager
from app.engines.scanner import scanner
from app.engines.validator import validator
from app.engines.verifier import verifier
from app.models import AttackChain, AuditLog, Finding, Patch, Scan, VerificationRun
from app.schemas import (
    ApplyAndVerifyRequest,
    AttackChainOut,
    AuditLogOut,
    FindingOut,
    PatchGenerateRequest,
    PatchOut,
    ScanCreateRequest,
    ScanOut,
    VerificationOut,
)
from app.ws_manager import ws_manager


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


BUNDLED_TARGETS = [
    {
        "key": "vuln-php",
        "name": "ShopSecure Demo (PHP 8.2 + SQLite)",
        "language": "PHP",
        "description": "Deliberately vulnerable PHP storefront with SQLi, Reflected XSS, Command Injection, Path Traversal, Insecure Deserialization, Hardcoded Secrets, JS Bundle Key Leak, Missing Auth/IDOR, and Cloud Metadata Proxy.",
        "default_url": settings.VULN_PHP_URL,
        "vulnerability_classes": [
            "SQL Injection",
            "Reflected XSS",
            "Command Injection",
            "Path Traversal",
            "Insecure Deserialization",
            "Hardcoded Secrets",
            "Missing Auth / IDOR",
        ],
    },
    {
        "key": "vuln-node",
        "name": "NodePulse Portal (Node.js + Express + SQLite)",
        "language": "Node.js",
        "description": "Deliberately vulnerable Express API & frontend bundle with SQLi, Reflected XSS, Command Injection, Path Traversal, eval() Deserialization, Leaked Service Token in bundle.js, and Cloud Config exposure.",
        "default_url": settings.VULN_NODE_URL,
        "vulnerability_classes": [
            "SQL Injection",
            "Reflected XSS",
            "Command Injection",
            "Path Traversal",
            "Insecure Deserialization",
            "Hardcoded Secrets",
            "Missing Auth / IDOR",
        ],
    },
]


async def _log_audit(
    db: AsyncSession,
    event_type: str,
    source: str,
    status: str,
    details: dict[str, Any],
    scan_id: str | None = None,
    finding_id: str | None = None,
    patch_id: str | None = None,
) -> None:
    entry = AuditLog(
        scan_id=scan_id,
        finding_id=finding_id,
        patch_id=patch_id,
        event_type=event_type,
        source=source,
        status=status,
        details=details,
    )
    db.add(entry)
    await db.commit()


async def _is_url_reachable(url: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=1.5, trust_env=False) as client:
            r = await client.get(url)
            return r.status_code < 500
    except Exception:
        return False


def _validate_custom_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(status_code=400, detail="Target URL must be a valid http:// or https:// URL.")


async def _seed_initial_demo_if_empty() -> None:
    """Seeds lightweight bundled-target metadata check on startup (never fake findings)."""
    await init_db()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await _seed_initial_demo_if_empty()
    yield


app = FastAPI(
    title="SecureLoop API",
    description="End-to-end automatic repair system for web application vulnerabilities with repair-effect verification and LLM hallucination suppression.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": "SecureLoop Orchestrator",
        "llm_configured": bool(settings.LLM_API_KEY.strip()),
        "llm_provider": settings.LLM_PROVIDER if settings.LLM_API_KEY.strip() else "template-fallback",
        "tools": scanner.available_tools(),
        "docker": sandbox_manager.docker_status(),
    }


@app.get("/api/targets")
async def list_targets() -> list[dict[str, Any]]:
    return BUNDLED_TARGETS


@app.get("/api/dashboard")
async def get_dashboard(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    scans = (await db.execute(select(Scan).order_by(desc(Scan.created_at)).limit(10))).scalars().all()
    all_findings = (await db.execute(select(Finding))).scalars().all()
    all_chains = (await db.execute(select(AttackChain))).scalars().all()
    verifications = (await db.execute(select(VerificationRun))).scalars().all()

    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    status_counts: dict[str, int] = {}
    for f in all_findings:
        severity_counts[f.severity] = severity_counts.get(f.severity, 0) + 1
        status_counts[f.status] = status_counts.get(f.status, 0) + 1

    verified_runs = [v for v in verifications if v.state == "Verified"]
    rolled_back_runs = [v for v in verifications if v.state == "Rolled Back"]
    total_ver = len(verified_runs) + len(rolled_back_runs)
    repair_success_rate = round((len(verified_runs) / total_ver) * 100, 1) if total_ver else 0.0
    avg_verification_ms = (
        round(sum(v.duration_ms for v in verifications) / len(verifications)) if verifications else 0
    )

    return {
        "total_scans": len(scans),
        "total_findings": len(all_findings),
        "total_chains": len(all_chains),
        "verified_repairs": len(verified_runs),
        "rolled_back_repairs": len(rolled_back_runs),
        "repair_success_rate": repair_success_rate,
        "avg_verification_ms": avg_verification_ms,
        "severity_counts": severity_counts,
        "status_counts": status_counts,
        "recent_scans": [ScanOut.model_validate(s).model_dump(mode="json") for s in scans],
    }


async def _execute_scan_job(scan_id: str, auto_repair_demo: bool = False) -> None:
    async with AsyncSessionLocal() as db:
        scan = await db.get(Scan, scan_id)
        if not scan:
            return

        scan.status = "running"
        await db.commit()

        async def progress(stage: str, pct: int, message: str) -> None:
            await ws_manager.broadcast(
                scan_id,
                {"type": "scan_progress", "scan_id": scan_id, "stage": stage, "progress": pct, "message": message},
            )

        try:
            await progress("sandbox", 5, "Creating isolated git-snapshotted sandbox...")
            start_ephemeral = False
            if scan.target_key and not await _is_url_reachable(scan.target_url):
                start_ephemeral = True

            sb_info = sandbox_manager.prepare_sandbox(
                scan_id=scan_id,
                target_key=scan.target_key,
                start_ephemeral=start_ephemeral,
            )
            if sb_info:
                scan.sandbox_dir = sb_info.sandbox_dir
                scan.sandbox_mode = sb_info.sandbox_mode
                scan.snapshot_commit = sb_info.snapshot_commit
                scan.snapshot_hash = sb_info.snapshot_hash
                if sb_info.live_url and start_ephemeral:
                    scan.target_url = sb_info.live_url
                await db.commit()
                await _log_audit(
                    db,
                    event_type="scan_event",
                    source="sandbox_manager",
                    status="success",
                    details={
                        "action": "sandbox_initialized",
                        "sandbox_dir": sb_info.sandbox_dir,
                        "sandbox_mode": sb_info.sandbox_mode,
                        "snapshot_commit": sb_info.snapshot_commit,
                        "snapshot_hash": sb_info.snapshot_hash,
                    },
                    scan_id=scan_id,
                )

            raw_findings, tool_status = await scanner.run_scan(
                scan_id=scan_id,
                target_url=scan.target_url,
                target_key=scan.target_key,
                sandbox_dir=scan.sandbox_dir,
                scan_depth=scan.scan_depth,
                progress_cb=progress,
            )

            # Build cross-stack correlation chains
            chains = correlator.correlate(raw_findings)

            for f_data in raw_findings:
                finding = Finding(
                    id=f_data["id"],
                    scan_id=scan_id,
                    title=f_data["title"],
                    vuln_type=f_data["vuln_type"],
                    cwe=f_data["cwe"],
                    severity=f_data["severity"],
                    layer=f_data["layer"],
                    language=f_data["language"],
                    file_path=f_data["file_path"],
                    line_number=f_data["line_number"],
                    code_snippet=f_data["code_snippet"],
                    endpoint=f_data.get("endpoint"),
                    evidence=f_data["evidence"],
                    attack_payload=f_data.get("attack_payload"),
                    chain_id=f_data.get("chain_id"),
                    status="Detected",
                )
                db.add(finding)

            for c_data in chains:
                chain = AttackChain(
                    id=c_data["id"],
                    scan_id=scan_id,
                    name=c_data["name"],
                    severity=c_data["severity"],
                    nodes=c_data["nodes"],
                    edges=c_data["edges"],
                    remediation_plan=c_data["remediation_plan"],
                )
                db.add(chain)

            sev_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
            for f in raw_findings:
                sev_counts[f["severity"]] = sev_counts.get(f["severity"], 0) + 1

            scan.tool_status = tool_status
            scan.summary = {
                "total_findings": len(raw_findings),
                "attack_chains": len(chains),
                "severity_counts": sev_counts,
            }
            scan.status = "completed"
            scan.completed_at = _now()
            await db.commit()

            await _log_audit(
                db,
                event_type="scan_event",
                source="scanner",
                status="completed",
                details={"findings": len(raw_findings), "chains": len(chains), "tool_status": tool_status},
                scan_id=scan_id,
            )

            if auto_repair_demo and scan.sandbox_dir:
                await progress("auto_repair", 95, "Running closed-loop auto-repair & verification on primary SQLi finding...")
                sqli_finding = next((f for f in raw_findings if f["vuln_type"] == "sql_injection"), None)
                if sqli_finding:
                    patch = await _generate_and_validate_patch_internal(
                        db=db,
                        scan=scan,
                        finding_id=sqli_finding["id"],
                        simulate_bad_patch=False,
                        max_retries=settings.MAX_PATCH_RETRIES,
                    )
                    await _apply_and_verify_internal(db=db, scan=scan, finding_id=sqli_finding["id"], patch_id=patch.id)

            await ws_manager.broadcast(
                scan_id,
                {
                    "type": "scan_completed",
                    "scan_id": scan_id,
                    "progress": 100,
                    "message": f"Scan complete: {len(raw_findings)} findings, {len(chains)} attack chains.",
                },
            )
        except Exception as exc:
            scan.status = "failed"
            scan.error_message = str(exc)
            scan.completed_at = _now()
            await db.commit()
            await ws_manager.broadcast(
                scan_id,
                {"type": "scan_failed", "scan_id": scan_id, "progress": 100, "message": str(exc)},
            )


@app.post("/api/scans", response_model=ScanOut)
async def create_scan(req: ScanCreateRequest, db: AsyncSession = Depends(get_db)) -> Scan:
    if req.target_key:
        target = next((t for t in BUNDLED_TARGETS if t["key"] == req.target_key), None)
        if not target:
            raise HTTPException(status_code=404, detail=f"Unknown bundled target: {req.target_key}")
        target_name = req.target_name or target["name"]
        target_url = req.target_url or target["default_url"]
        target_key = target["key"]
    else:
        if not settings.ALLOW_ARBITRARY_URLS:
            raise HTTPException(status_code=403, detail="Arbitrary URL scanning disabled by configuration.")
        if not req.target_url:
            raise HTTPException(status_code=400, detail="Provide either `target_key` or `target_url`.")
        _validate_custom_url(req.target_url)
        target_url = req.target_url
        target_name = req.target_name or urlparse(target_url).netloc
        target_key = None

    scan = Scan(
        id=_new_id("scan"),
        target_name=target_name,
        target_key=target_key,
        target_url=target_url,
        scan_depth=req.scan_depth,
        status="queued",
    )
    db.add(scan)
    await db.commit()
    await db.refresh(scan)

    asyncio.create_task(_execute_scan_job(scan.id, auto_repair_demo=False))
    return scan


@app.post("/api/demo/run", response_model=ScanOut)
async def run_demo_scan(
    target_key: str = Query(default="vuln-php"),
    auto_repair: bool = Query(default=True),
    db: AsyncSession = Depends(get_db),
) -> Scan:
    target = next((t for t in BUNDLED_TARGETS if t["key"] == target_key), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Unknown bundled target: {target_key}")

    scan = Scan(
        id=_new_id("scan"),
        target_name=target["name"],
        target_key=target["key"],
        target_url=target["default_url"],
        scan_depth="standard",
        status="queued",
    )
    db.add(scan)
    await db.commit()
    await db.refresh(scan)

    asyncio.create_task(_execute_scan_job(scan.id, auto_repair_demo=auto_repair))
    return scan


@app.get("/api/scans", response_model=list[ScanOut])
async def list_scans(db: AsyncSession = Depends(get_db)) -> list[Scan]:
    res = await db.execute(select(Scan).order_by(desc(Scan.created_at)))
    return list(res.scalars().all())


@app.get("/api/scans/{scan_id}", response_model=ScanOut)
async def get_scan(scan_id: str, db: AsyncSession = Depends(get_db)) -> Scan:
    scan = await db.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan


@app.get("/api/findings", response_model=list[FindingOut])
async def list_all_findings(scan_id: str | None = None, db: AsyncSession = Depends(get_db)) -> list[Finding]:
    stmt = select(Finding).order_by(desc(Finding.created_at))
    if scan_id:
        stmt = stmt.where(Finding.scan_id == scan_id)
    res = await db.execute(stmt)
    return list(res.scalars().all())


@app.get("/api/scans/{scan_id}/findings", response_model=list[FindingOut])
async def list_scan_findings(scan_id: str, db: AsyncSession = Depends(get_db)) -> list[Finding]:
    res = await db.execute(select(Finding).where(Finding.scan_id == scan_id))
    return list(res.scalars().all())


@app.get("/api/chains", response_model=list[AttackChainOut])
async def list_chains(scan_id: str | None = None, db: AsyncSession = Depends(get_db)) -> list[AttackChain]:
    stmt = select(AttackChain).order_by(desc(AttackChain.created_at))
    if scan_id:
        stmt = stmt.where(AttackChain.scan_id == scan_id)
    res = await db.execute(stmt)
    return list(res.scalars().all())


@app.get("/api/scans/{scan_id}/chains", response_model=list[AttackChainOut])
async def list_scan_chains(scan_id: str, db: AsyncSession = Depends(get_db)) -> list[AttackChain]:
    res = await db.execute(select(AttackChain).where(AttackChain.scan_id == scan_id))
    return list(res.scalars().all())


async def _generate_and_validate_patch_internal(
    db: AsyncSession,
    scan: Scan,
    finding_id: str,
    simulate_bad_patch: bool,
    max_retries: int,
) -> Patch:
    finding = await db.get(Finding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    if not scan.sandbox_dir:
        raise HTTPException(status_code=400, detail="Patching is only supported on scans with an isolated sandbox.")

    f_dict = {
        "id": finding.id,
        "title": finding.title,
        "vuln_type": finding.vuln_type,
        "cwe": finding.cwe,
        "severity": finding.severity,
        "layer": finding.layer,
        "language": finding.language,
        "file_path": finding.file_path,
        "line_number": finding.line_number,
        "endpoint": finding.endpoint,
        "evidence": finding.evidence,
        "attack_payload": finding.attack_payload,
    }

    best_candidate: dict[str, Any] | None = None
    best_validation: dict[str, Any] | None = None
    feedback: str | None = None
    retries_used = 0
    attempts = 1 if simulate_bad_patch else max(1, max_retries)

    for attempt in range(1, attempts + 1):
        candidate = await patch_generator.generate_patch(
            finding=f_dict,
            sandbox_dir=scan.sandbox_dir,
            simulate_bad_patch=simulate_bad_patch,
            feedback=feedback,
            attempt=attempt,
        )

        await _log_audit(
            db,
            event_type="llm_call" if candidate["generation_source"] == "LLM-generated" else "patch_attempt",
            source=candidate["generation_source"],
            status="generated",
            details={
                "attempt": attempt,
                "model": candidate["model_name"],
                "file_path": candidate["file_path"],
                "llm_audit": candidate["llm_audit"],
            },
            scan_id=scan.id,
            finding_id=finding.id,
        )

        val_report = await validator.validate_patch(
            finding=f_dict,
            candidate=candidate,
            sandbox_dir=scan.sandbox_dir,
            target_key=scan.target_key,
            target_url=scan.target_url,
        )

        await _log_audit(
            db,
            event_type="validation_step",
            source="validator",
            status="passed" if val_report["passed"] else "failed",
            details={
                "attempt": attempt,
                "confidence_score": val_report["confidence_score"],
                "failure_summary": val_report["failure_summary"],
                "syntax_check": val_report["syntax_check"],
                "static_analysis": val_report["static_analysis"],
                "counterexample_tests": val_report["counterexample_tests"],
                "differential_check": val_report["differential_check"],
            },
            scan_id=scan.id,
            finding_id=finding.id,
        )

        if best_validation is None or val_report["confidence_score"] >= best_validation["confidence_score"]:
            best_candidate = candidate
            best_validation = val_report

        if val_report["passed"]:
            break

        if attempt < attempts:
            retries_used += 1
            feedback = val_report["failure_summary"]
            await _log_audit(
                db,
                event_type="retry",
                source="orchestrator",
                status="retrying",
                details={"next_attempt": attempt + 1, "feedback": feedback},
                scan_id=scan.id,
                finding_id=finding.id,
            )

    assert best_candidate is not None and best_validation is not None

    patch = Patch(
        id=_new_id("pat"),
        scan_id=scan.id,
        finding_id=finding.id,
        file_path=best_candidate["file_path"],
        original_code=best_candidate["original_code"],
        patched_code=best_candidate["patched_code"],
        unified_diff=best_candidate["unified_diff"],
        explanation=best_candidate["explanation"],
        generation_source=best_candidate["generation_source"],
        model_name=best_candidate["model_name"],
        confidence_score=best_validation["confidence_score"],
        retries_used=retries_used,
        validation_report=best_validation,
        status="Patch Generated",
    )
    db.add(patch)
    finding.status = "Patch Generated"
    await db.commit()
    await db.refresh(patch)

    await ws_manager.broadcast(
        scan.id,
        {"type": "patch_generated", "scan_id": scan.id, "finding_id": finding.id, "patch_id": patch.id},
    )
    return patch


@app.post("/api/findings/{finding_id}/patch", response_model=PatchOut)
async def generate_patch_for_finding(
    finding_id: str,
    req: PatchGenerateRequest,
    db: AsyncSession = Depends(get_db),
) -> Patch:
    finding = await db.get(Finding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    scan = await db.get(Scan, finding.scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    return await _generate_and_validate_patch_internal(
        db=db,
        scan=scan,
        finding_id=finding_id,
        simulate_bad_patch=req.simulate_bad_patch,
        max_retries=req.max_retries,
    )


@app.get("/api/patches", response_model=list[PatchOut])
async def list_patches(
    scan_id: str | None = None,
    finding_id: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[Patch]:
    stmt = select(Patch).order_by(desc(Patch.created_at))
    if scan_id:
        stmt = stmt.where(Patch.scan_id == scan_id)
    if finding_id:
        stmt = stmt.where(Patch.finding_id == finding_id)
    res = await db.execute(stmt)
    return list(res.scalars().all())


async def _apply_and_verify_internal(
    db: AsyncSession,
    scan: Scan,
    finding_id: str,
    patch_id: str | None,
) -> VerificationRun:
    finding = await db.get(Finding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    if not scan.sandbox_dir:
        raise HTTPException(status_code=400, detail="Scan has no sandbox workspace.")

    if patch_id:
        patch = await db.get(Patch, patch_id)
    else:
        res = await db.execute(
            select(Patch).where(Patch.finding_id == finding_id).order_by(desc(Patch.created_at)).limit(1)
        )
        patch = res.scalar_one_or_none()

    if not patch:
        raise HTTPException(status_code=404, detail="No generated patch found for this finding.")

    finding.status = "Applied"
    patch.status = "Applied"
    await db.commit()

    await _log_audit(
        db,
        event_type="apply_patch",
        source="sandbox_manager",
        status="applied",
        details={"file_path": patch.file_path, "generation_source": patch.generation_source},
        scan_id=scan.id,
        finding_id=finding.id,
        patch_id=patch.id,
    )

    finding.status = "Verifying"
    await db.commit()

    result = await verifier.apply_and_verify(
        scan={
            "id": scan.id,
            "sandbox_dir": scan.sandbox_dir,
            "target_key": scan.target_key,
            "target_url": scan.target_url,
        },
        finding={
            "id": finding.id,
            "title": finding.title,
            "vuln_type": finding.vuln_type,
            "language": finding.language,
            "file_path": finding.file_path,
            "attack_payload": finding.attack_payload,
            "created_at": finding.created_at,
        },
        patch={
            "id": patch.id,
            "file_path": patch.file_path,
            "patched_code": patch.patched_code,
            "generation_source": patch.generation_source,
            "confidence_score": patch.confidence_score,
            "created_at": patch.created_at,
        },
    )

    final_state = result["state"]
    finding.status = final_state
    patch.status = final_state

    verification = VerificationRun(
        id=_new_id("ver"),
        scan_id=scan.id,
        finding_id=finding.id,
        patch_id=patch.id,
        state=final_state,
        timeline=result["timeline"],
        attack_replay=result["attack_replay"],
        functional_tests=result["functional_tests"],
        regression_scan=result["regression_scan"],
        rollback_performed=result["rollback_performed"],
        rollback_reason=result["rollback_reason"],
        pre_patch_hash=result["pre_patch_hash"],
        post_rollback_hash=result["post_rollback_hash"],
        duration_ms=result["duration_ms"],
    )
    db.add(verification)
    await db.commit()
    await db.refresh(verification)

    await _log_audit(
        db,
        event_type="rollback" if result["rollback_performed"] else "verification",
        source="verifier",
        status=final_state.lower().replace(" ", "_"),
        details={
            "state": final_state,
            "attack_replay_passed": result["attack_replay"].get("passed"),
            "functional_tests_passed": result["functional_tests"].get("passed"),
            "regression_scan_passed": result["regression_scan"].get("passed"),
            "rollback_performed": result["rollback_performed"],
            "rollback_reason": result["rollback_reason"],
            "pre_patch_hash": result["pre_patch_hash"],
            "post_rollback_hash": result["post_rollback_hash"],
            "duration_ms": result["duration_ms"],
        },
        scan_id=scan.id,
        finding_id=finding.id,
        patch_id=patch.id,
    )

    await ws_manager.broadcast(
        scan.id,
        {
            "type": "verification_completed",
            "scan_id": scan.id,
            "finding_id": finding.id,
            "patch_id": patch.id,
            "state": final_state,
        },
    )
    return verification


@app.post("/api/findings/{finding_id}/verify", response_model=VerificationOut)
async def verify_finding_patch(
    finding_id: str,
    req: ApplyAndVerifyRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> VerificationRun:
    finding = await db.get(Finding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    scan = await db.get(Scan, finding.scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    return await _apply_and_verify_internal(
        db=db,
        scan=scan,
        finding_id=finding_id,
        patch_id=req.patch_id if req else None,
    )


@app.get("/api/verifications", response_model=list[VerificationOut])
async def list_verifications(scan_id: str | None = None, db: AsyncSession = Depends(get_db)) -> list[VerificationRun]:
    stmt = select(VerificationRun).order_by(desc(VerificationRun.created_at))
    if scan_id:
        stmt = stmt.where(VerificationRun.scan_id == scan_id)
    res = await db.execute(stmt)
    return list(res.scalars().all())


@app.get("/api/audit-logs", response_model=list[AuditLogOut])
async def list_audit_logs(
    scan_id: str | None = None,
    event_type: str | None = None,
    limit: int = Query(default=200, le=1000),
    db: AsyncSession = Depends(get_db),
) -> list[AuditLog]:
    stmt = select(AuditLog).order_by(desc(AuditLog.id)).limit(limit)
    if scan_id:
        stmt = stmt.where(AuditLog.scan_id == scan_id)
    if event_type:
        stmt = stmt.where(AuditLog.event_type == event_type)
    res = await db.execute(stmt)
    return list(res.scalars().all())


@app.get("/api/audit-logs/export")
async def export_audit_logs(scan_id: str | None = None, db: AsyncSession = Depends(get_db)) -> JSONResponse:
    stmt = select(AuditLog).order_by(AuditLog.id)
    if scan_id:
        stmt = stmt.where(AuditLog.scan_id == scan_id)
    rows = (await db.execute(stmt)).scalars().all()
    payload = [AuditLogOut.model_validate(r).model_dump(mode="json") for r in rows]
    return JSONResponse(
        content={"exported_at": _now().isoformat(), "count": len(payload), "audit_logs": payload},
        headers={"Content-Disposition": 'attachment; filename="secureloop-audit-trail.json"'},
    )


@app.websocket("/ws/scans/{scan_id}")
async def ws_scan_progress(websocket: WebSocket, scan_id: str) -> None:
    await ws_manager.connect(websocket, scan_id=scan_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, scan_id=scan_id)


@app.websocket("/ws/events")
async def ws_global_events(websocket: WebSocket) -> None:
    await ws_manager.connect(websocket, scan_id=None)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, scan_id=None)
