from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Scan(Base):
    __tablename__ = "scans"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    target_name: Mapped[str] = mapped_column(String(128))
    target_key: Mapped[str | None] = mapped_column(String(64), nullable=True)  # vuln-php | vuln-node | custom
    target_url: Mapped[str] = mapped_column(String(512))
    scan_depth: Mapped[str] = mapped_column(String(32), default="standard")
    status: Mapped[str] = mapped_column(String(32), default="queued")  # queued|running|completed|failed
    sandbox_dir: Mapped[str | None] = mapped_column(String(512), nullable=True)
    sandbox_mode: Mapped[str] = mapped_column(String(64), default="local-git")
    snapshot_commit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    snapshot_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    summary: Mapped[dict] = mapped_column(JSON, default=dict)
    tool_status: Mapped[dict] = mapped_column(JSON, default=dict)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Finding(Base):
    __tablename__ = "findings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scan_id: Mapped[str] = mapped_column(String(64), ForeignKey("scans.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(256))
    vuln_type: Mapped[str] = mapped_column(String(64))  # sql_injection, xss, command_injection, path_traversal, insecure_deserialization, hardcoded_secret, missing_auth, infra_misconfig
    cwe: Mapped[str] = mapped_column(String(32))
    severity: Mapped[str] = mapped_column(String(16))  # critical|high|medium|low
    layer: Mapped[str] = mapped_column(String(32))  # frontend_js|backend_api|cloud_infra
    language: Mapped[str] = mapped_column(String(32), default="unknown")  # php|javascript|json|nginx
    file_path: Mapped[str] = mapped_column(String(512))
    line_number: Mapped[int] = mapped_column(Integer, default=1)
    code_snippet: Mapped[str] = mapped_column(Text, default="")
    endpoint: Mapped[str | None] = mapped_column(String(256), nullable=True)
    evidence: Mapped[str] = mapped_column(Text, default="")
    attack_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    chain_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="Detected")
    # State machine: Detected -> Patch Generated -> Applied -> Verifying -> Verified | Rolled Back
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AttackChain(Base):
    __tablename__ = "attack_chains"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scan_id: Mapped[str] = mapped_column(String(64), ForeignKey("scans.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(256))
    severity: Mapped[str] = mapped_column(String(16))
    nodes: Mapped[list] = mapped_column(JSON, default=list)
    edges: Mapped[list] = mapped_column(JSON, default=list)
    remediation_plan: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Patch(Base):
    __tablename__ = "patches"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scan_id: Mapped[str] = mapped_column(String(64), ForeignKey("scans.id", ondelete="CASCADE"), index=True)
    finding_id: Mapped[str] = mapped_column(String(64), ForeignKey("findings.id", ondelete="CASCADE"), index=True)
    file_path: Mapped[str] = mapped_column(String(512))
    original_code: Mapped[str] = mapped_column(Text)
    patched_code: Mapped[str] = mapped_column(Text)
    unified_diff: Mapped[str] = mapped_column(Text)
    explanation: Mapped[str] = mapped_column(Text)
    generation_source: Mapped[str] = mapped_column(String(32))  # LLM-generated | template-generated | simulated-bad
    model_name: Mapped[str] = mapped_column(String(64), default="template-engine")
    confidence_score: Mapped[float] = mapped_column(Float, default=0.0)
    retries_used: Mapped[int] = mapped_column(Integer, default=0)
    validation_report: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(32), default="Patch Generated")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class VerificationRun(Base):
    __tablename__ = "verification_runs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scan_id: Mapped[str] = mapped_column(String(64), ForeignKey("scans.id", ondelete="CASCADE"), index=True)
    finding_id: Mapped[str] = mapped_column(String(64), ForeignKey("findings.id", ondelete="CASCADE"), index=True)
    patch_id: Mapped[str] = mapped_column(String(64), ForeignKey("patches.id", ondelete="CASCADE"), index=True)
    state: Mapped[str] = mapped_column(String(32))  # Verified | Rolled Back | Verifying
    timeline: Mapped[list] = mapped_column(JSON, default=list)
    attack_replay: Mapped[dict] = mapped_column(JSON, default=dict)
    functional_tests: Mapped[dict] = mapped_column(JSON, default=dict)
    regression_scan: Mapped[dict] = mapped_column(JSON, default=dict)
    rollback_performed: Mapped[bool] = mapped_column(Boolean, default=False)
    rollback_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    pre_patch_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    post_rollback_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    scan_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    finding_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    patch_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    event_type: Mapped[str] = mapped_column(String(64))  # llm_call | patch_attempt | validation_step | retry | apply_patch | verification | rollback | scan_event
    source: Mapped[str] = mapped_column(String(64), default="orchestrator")
    status: Mapped[str] = mapped_column(String(32), default="info")
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
