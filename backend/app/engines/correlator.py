import uuid
from typing import Any


class AttackChainCorrelator:
    """Correlates frontend JS, backend API, and cloud/infra findings into interactive attack chains."""

    def correlate(self, findings: list[dict[str, Any]]) -> list[dict[str, Any]]:
        if not findings:
            return []

        js_findings = [f for f in findings if f["layer"] == "frontend_js"]
        api_findings = [f for f in findings if f["layer"] == "backend_api"]
        infra_findings = [f for f in findings if f["layer"] == "cloud_infra"]

        chains: list[dict[str, Any]] = []

        # Primary Multi-Layer Chain: JS Secret Leak -> Missing Auth/IDOR -> Cloud Metadata / CORS
        auth_or_idor = [f for f in api_findings if f["vuln_type"] in {"missing_auth", "sql_injection"}]
        metadata_or_cors = [f for f in infra_findings if "Metadata" in f["title"] or "CORS" in f["title"] or "Storage" in f["title"]]

        if js_findings and auth_or_idor:
            chain_id = f"chain_{uuid.uuid4().hex[:8]}"
            root = js_findings[0]
            # Prefer missing_auth first as the direct trust target, else first SQLi/API finding
            api_node_finding = next((f for f in auth_or_idor if f["vuln_type"] == "missing_auth"), auth_or_idor[0])

            nodes: list[dict[str, Any]] = []
            edges: list[dict[str, Any]] = []

            root["chain_id"] = chain_id
            api_node_finding["chain_id"] = chain_id

            nodes.append(self._node(root, x=60, y=140, role="root"))
            nodes.append(self._node(api_node_finding, x=410, y=140, role="pivot"))

            leaked_secret = (root.get("attack_payload") or {}).get("leaked_secret", "embedded API key")
            edges.append(
                {
                    "id": f"e_{root['id']}_{api_node_finding['id']}",
                    "source": root["id"],
                    "target": api_node_finding["id"],
                    "label": f"leaks key `{leaked_secret[:14]}...` -> authenticates / bypasses auth",
                    "animated": True,
                }
            )

            # Add secondary backend exploitation node if both missing_auth and SQLi/CmdI exist
            secondary_api = [f for f in api_findings if f["id"] != api_node_finding["id"] and f["vuln_type"] in {"sql_injection", "command_injection", "path_traversal"}]
            pivot_source = api_node_finding
            if secondary_api:
                sec = secondary_api[0]
                sec["chain_id"] = chain_id
                nodes.append(self._node(sec, x=410, y=310, role="impact"))
                edges.append(
                    {
                        "id": f"e_{api_node_finding['id']}_{sec['id']}",
                        "source": api_node_finding["id"],
                        "target": sec["id"],
                        "label": "exposed API surface enables injection / data extraction",
                        "animated": True,
                    }
                )

            if metadata_or_cors:
                infra_target = metadata_or_cors[0]
                infra_target["chain_id"] = chain_id
                nodes.append(self._node(infra_target, x=770, y=140, role="crown_jewel"))
                edges.append(
                    {
                        "id": f"e_{pivot_source['id']}_{infra_target['id']}",
                        "source": pivot_source["id"],
                        "target": infra_target["id"],
                        "label": "exposes metadata proxy / cross-origin IAM reachability",
                        "animated": True,
                    }
                )
                if len(metadata_or_cors) > 1:
                    infra_extra = metadata_or_cors[1]
                    infra_extra["chain_id"] = chain_id
                    nodes.append(self._node(infra_extra, x=770, y=310, role="amplifier"))
                    edges.append(
                        {
                            "id": f"e_{root['id']}_{infra_extra['id']}",
                            "source": root["id"],
                            "target": infra_extra["id"],
                            "label": "wildcard CORS allows cross-origin token/data exfiltration",
                            "animated": False,
                        }
                    )

            chains.append(
                {
                    "id": chain_id,
                    "name": "Cross-Stack Credential Leak -> API Auth Bypass -> Cloud Metadata Chain",
                    "severity": "critical",
                    "nodes": nodes,
                    "edges": edges,
                    "remediation_plan": {
                        "root_finding_id": root["id"],
                        "chokepoint_finding_id": api_node_finding["id"],
                        "strategy": "Break the chain at Layer 1 (JS Secret Removal) and Layer 2 (Strict Server-Side Auth Enforcement)",
                        "steps": [
                            {
                                "priority": 1,
                                "finding_id": root["id"],
                                "layer": "frontend_js",
                                "action": f"Remove leaked secret from {root['file_path']} and rotate credential.",
                                "breaks_links": len(edges),
                            },
                            {
                                "priority": 2,
                                "finding_id": api_node_finding["id"],
                                "layer": "backend_api",
                                "action": f"Enforce verified session/Bearer token auth + ownership checks in {api_node_finding['file_path']}.",
                                "breaks_links": max(1, len(edges) - 1),
                            },
                            *(
                                [
                                    {
                                        "priority": 3,
                                        "finding_id": metadata_or_cors[0]["id"],
                                        "layer": "cloud_infra",
                                        "action": f"Disable IMDSv1 / restrict metadata proxy & CORS wildcard in {metadata_or_cors[0]['file_path']}.",
                                        "breaks_links": 1,
                                    }
                                ]
                                if metadata_or_cors
                                else []
                            ),
                        ],
                    },
                }
            )

        # Secondary Backend -> Infra Chain (e.g., Command Injection / Path Traversal -> Hardcoded Backend Secret / Infra)
        high_impact = [f for f in api_findings if f["vuln_type"] in {"command_injection", "path_traversal"} and not f.get("chain_id")]
        backend_secrets = [f for f in api_findings if f["vuln_type"] == "hardcoded_secret" and not f.get("chain_id")]
        if high_impact and (backend_secrets or infra_findings):
            chain_id = f"chain_{uuid.uuid4().hex[:8]}"
            entry = high_impact[0]
            target = backend_secrets[0] if backend_secrets else infra_findings[0]
            entry["chain_id"] = chain_id
            target["chain_id"] = chain_id

            nodes = [
                self._node(entry, x=100, y=140, role="root"),
                self._node(target, x=520, y=140, role="crown_jewel"),
            ]
            edges = [
                {
                    "id": f"e_{entry['id']}_{target['id']}",
                    "source": entry["id"],
                    "target": target["id"],
                    "label": "arbitrary file/command execution reads backend secrets & cloud config",
                    "animated": True,
                }
            ]
            chains.append(
                {
                    "id": chain_id,
                    "name": f"{entry['title']} -> Secret / Infrastructure Compromise",
                    "severity": "critical",
                    "nodes": nodes,
                    "edges": edges,
                    "remediation_plan": {
                        "root_finding_id": entry["id"],
                        "chokepoint_finding_id": entry["id"],
                        "strategy": "Eliminate OS/Filesystem injection sink at entry node to sever secret exfiltration path.",
                        "steps": [
                            {
                                "priority": 1,
                                "finding_id": entry["id"],
                                "layer": entry["layer"],
                                "action": f"Sanitize input / enforce strict allowlist & path containment in {entry['file_path']}.",
                                "breaks_links": 1,
                            },
                            {
                                "priority": 2,
                                "finding_id": target["id"],
                                "layer": target["layer"],
                                "action": f"Move hardcoded secrets to environment variables in {target['file_path']}.",
                                "breaks_links": 1,
                            },
                        ],
                    },
                }
            )

        return chains

    def _node(self, finding: dict[str, Any], x: int, y: int, role: str) -> dict[str, Any]:
        return {
            "id": finding["id"],
            "position": {"x": x, "y": y},
            "data": {
                "label": finding["title"],
                "layer": finding["layer"],
                "severity": finding["severity"],
                "cwe": finding["cwe"],
                "file_path": finding["file_path"],
                "endpoint": finding.get("endpoint") or "",
                "role": role,
                "status": finding.get("status", "Detected"),
            },
        }


correlator = AttackChainCorrelator()
