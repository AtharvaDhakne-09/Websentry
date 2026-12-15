from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class ScanCreateRequest(BaseModel):
    target_key: str | None = Field(default=None, description="vuln-php | vuln-node | None for custom URL")
    target_url: str | None = Field(default=None, description="Target HTTP URL")
    scan_depth: str = Field(default="standard", description="quick | standard | deep")
    target_name: str | None = None


class PatchGenerateRequest(BaseModel):
    simulate_bad_patch: bool = False
    max_retries: int = 3


class ApplyAndVerifyRequest(BaseModel):
    patch_id: str | None = None


class ScanOut(BaseModel):
    id: str
    target_name: str
    target_key: str | None
    target_url: str
    scan_depth: str
    status: str
    sandbox_dir: str | None
    sandbox_mode: str
    snapshot_commit: str | None
    snapshot_hash: str | None
    summary: dict[str, Any]
    tool_status: dict[str, Any]
    error_message: str | None
    created_at: datetime
    completed_at: datetime | None

    model_config = {"from_attributes": True}


class FindingOut(BaseModel):
    id: str
    scan_id: str
    title: str
    vuln_type: str
    cwe: str
    severity: str
    layer: str
    language: str
    file_path: str
    line_number: int
    code_snippet: str
    endpoint: str | None
    evidence: str
    attack_payload: dict[str, Any] | None
    chain_id: str | None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AttackChainOut(BaseModel):
    id: str
    scan_id: str
    name: str
    severity: str
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]
    remediation_plan: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class PatchOut(BaseModel):
    id: str
    scan_id: str
    finding_id: str
    file_path: str
    original_code: str
    patched_code: str
    unified_diff: str
    explanation: str
    generation_source: str
    model_name: str
    confidence_score: float
    retries_used: int
    validation_report: dict[str, Any]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class VerificationOut(BaseModel):
    id: str
    scan_id: str
    finding_id: str
    patch_id: str
    state: str
    timeline: list[dict[str, Any]]
    attack_replay: dict[str, Any]
    functional_tests: dict[str, Any]
    regression_scan: dict[str, Any]
    rollback_performed: bool
    rollback_reason: str | None
    pre_patch_hash: str | None
    post_rollback_hash: str | None
    duration_ms: int
    created_at: datetime

    model_config = {"from_attributes": True}


class AuditLogOut(BaseModel):
    id: int
    scan_id: str | None
    finding_id: str | None
    patch_id: str | None
    event_type: str
    source: str
    status: str
    details: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}
