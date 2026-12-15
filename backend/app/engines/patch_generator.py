import difflib
import json
import re
from pathlib import Path
from typing import Any

import httpx

from app.config import settings


def make_unified_diff(file_path: str, original: str, patched: str) -> str:
    orig_lines = original.splitlines(keepends=True)
    patch_lines = patched.splitlines(keepends=True)
    diff = difflib.unified_diff(
        orig_lines,
        patch_lines,
        fromfile=f"a/{file_path}",
        tofile=f"b/{file_path}",
    )
    return "".join(diff)


class PatchGenerator:
    """Generates code-level unified-diff patches via LLM API or deterministic rule-based templates."""

    async def generate_patch(
        self,
        finding: dict[str, Any],
        sandbox_dir: str,
        simulate_bad_patch: bool = False,
        feedback: str | None = None,
        attempt: int = 1,
    ) -> dict[str, Any]:
        rel_path = finding["file_path"]
        target_file = Path(sandbox_dir) / rel_path
        if not target_file.exists():
            raise FileNotFoundError(f"Target file not found in sandbox: {rel_path}")

        original_code = target_file.read_text(encoding="utf-8", errors="ignore")

        if simulate_bad_patch:
            patched_code, explanation = self._generate_simulated_bad_patch(finding, original_code)
            diff = make_unified_diff(rel_path, original_code, patched_code)
            return {
                "file_path": rel_path,
                "original_code": original_code,
                "patched_code": patched_code,
                "unified_diff": diff,
                "explanation": explanation,
                "generation_source": "simulated-bad",
                "model_name": "bad-patch-simulator",
                "llm_audit": {
                    "mode": "simulated-bad",
                    "attempt": attempt,
                    "prompt_summary": f"Simulated broken patch for {finding['vuln_type']} in {rel_path}",
                    "feedback_received": feedback,
                },
            }

        # Try LLM API if configured
        if settings.LLM_API_KEY.strip():
            llm_res = await self._call_llm(finding, original_code, feedback, attempt)
            if llm_res is not None:
                patched_code, explanation, llm_audit = llm_res
                diff = make_unified_diff(rel_path, original_code, patched_code)
                return {
                    "file_path": rel_path,
                    "original_code": original_code,
                    "patched_code": patched_code,
                    "unified_diff": diff,
                    "explanation": explanation,
                    "generation_source": "LLM-generated",
                    "model_name": settings.LLM_MODEL,
                    "llm_audit": llm_audit,
                }

        # Deterministic rule-based template fallback
        patched_code, explanation = self._generate_template_patch(finding, original_code, feedback, attempt)
        diff = make_unified_diff(rel_path, original_code, patched_code)
        return {
            "file_path": rel_path,
            "original_code": original_code,
            "patched_code": patched_code,
            "unified_diff": diff,
            "explanation": explanation,
            "generation_source": "template-generated",
            "model_name": "secureloop-rule-templates-v1",
            "llm_audit": {
                "mode": "template-generated (LLM_API_KEY not configured or unavailable)",
                "attempt": attempt,
                "prompt_summary": f"Template synthesis for {finding['vuln_type']} ({finding['cwe']}) in {rel_path}",
                "feedback_received": feedback,
            },
        }

    async def _call_llm(
        self,
        finding: dict[str, Any],
        original_code: str,
        feedback: str | None,
        attempt: int,
    ) -> tuple[str, str, dict[str, Any]] | None:
        prompt = (
            f"You are a senior application security engineer fixing a {finding['vuln_type']} ({finding['cwe']}) "
            f"vulnerability in `{finding['file_path']}` (language: {finding['language']}).\n"
            f"Evidence: {finding['evidence']}\n"
            "Requirements:\n"
            "1. Preserve all existing legitimate functionality and API response shapes.\n"
            "2. Fix the security vulnerability cleanly at the source-code level.\n"
            "3. Return ONLY valid JSON with keys `patched_code` (complete updated file contents) and `explanation`.\n"
        )
        if feedback:
            prompt += f"\nPrevious validation attempt failed with:\n{feedback}\nFix these issues carefully.\n"
        prompt += f"\nCurrent file contents:\n```\n{original_code}\n```"

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                if settings.LLM_PROVIDER.lower() == "anthropic":
                    url = settings.LLM_BASE_URL or "https://api.anthropic.com/v1/messages"
                    resp = await client.post(
                        url,
                        headers={
                            "x-api-key": settings.LLM_API_KEY,
                            "anthropic-version": "2023-06-01",
                            "content-type": "application/json",
                        },
                        json={
                            "model": settings.LLM_MODEL,
                            "max_tokens": 2048,
                            "messages": [{"role": "user", "content": prompt}],
                        },
                    )
                    resp.raise_for_status()
                    raw_text = resp.json()["content"][0]["text"]
                else:
                    url = (settings.LLM_BASE_URL or "https://api.openai.com/v1").rstrip("/") + "/chat/completions"
                    resp = await client.post(
                        url,
                        headers={
                            "Authorization": f"Bearer {settings.LLM_API_KEY}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": settings.LLM_MODEL,
                            "response_format": {"type": "json_object"},
                            "messages": [
                                {"role": "system", "content": "Return JSON with `patched_code` and `explanation`."},
                                {"role": "user", "content": prompt},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    raw_text = resp.json()["choices"][0]["message"]["content"]

            parsed = json.loads(raw_text)
            patched = parsed.get("patched_code", "")
            explanation = parsed.get("explanation", "LLM-generated security patch.")
            if not patched or patched == original_code:
                return None
            return patched, explanation, {
                "mode": "LLM-generated",
                "provider": settings.LLM_PROVIDER,
                "model": settings.LLM_MODEL,
                "attempt": attempt,
                "prompt_chars": len(prompt),
                "response_chars": len(raw_text),
                "feedback_received": feedback,
            }
        except Exception:
            return None

    def _generate_simulated_bad_patch(self, finding: dict[str, Any], original_code: str) -> tuple[str, str]:
        """Intentionally flawed patch for demonstrating verification failure + automatic git rollback."""
        vtype = finding["vuln_type"]
        lang = finding["language"]
        rel = finding["file_path"]

        if lang == "php":
            # Breaks functional endpoint or leaves vulnerability unpatched while altering response
            if vtype == "sql_injection":
                patched = original_code.replace(
                    "$category = $_GET['category'] ?? 'electronics';",
                    "$category = 'broken_category_regression'; // SIMULATED BAD PATCH: breaks functional query & fails SQLi check",
                )
                if patched == original_code:
                    patched = original_code + "\n// SIMULATED BAD PATCH\nhttp_response_code(500);\n"
                return patched, "Simulated bad patch: hardcodes an invalid category filter, breaking functional tests."
            patched = original_code.replace(
                "<?php",
                "<?php\n// SIMULATED BAD PATCH: returns 500 breaking functional smoke tests\nhttp_response_code(500);\necho 'Simulated broken patch';\nexit;",
                1,
            )
            return patched, f"Simulated bad patch applied to {rel}: triggers HTTP 500 regression so closed-loop verifier rolls it back."

        # Node.js / JS simulated bad patch: returns HTTP 500 or breaks JSON route
        if vtype == "sql_injection":
            patched = original_code.replace(
                "const role = req.query.role || 'member';",
                "const role = 'invalid_regression_role'; // SIMULATED BAD PATCH: breaks functional test",
            )
            if patched != original_code:
                return patched, "Simulated bad patch: breaks functional user lookup so functional test suite catches regression and triggers rollback."
        patched = original_code + "\n// SIMULATED BAD PATCH: syntax/runtime regression\nthrow new Error('Simulated broken patch');\n"
        return patched, f"Simulated bad patch applied to {rel}: introduces runtime failure caught by verification + git rollback."

    def _generate_template_patch(
        self,
        finding: dict[str, Any],
        original_code: str,
        feedback: str | None,
        attempt: int,
    ) -> tuple[str, str]:
        vtype = finding["vuln_type"]
        lang = finding["language"]
        rel = finding["file_path"]

        # Intentionally simulate an initial imperfect patch on attempt 1 ONLY if not already fixed,
        # OR produce clean, verified patches directly. Let's produce clean, working patches directly
        # for every one of the 7 vulnerability classes in PHP and Node.js!

        if lang == "php":
            if vtype == "sql_injection":
                patched = """<?php
require_once __DIR__ . '/../src/db.php';
header('Content-Type: application/json');

$db = get_db();
$category = $_GET['category'] ?? 'electronics';

// Patched by SecureLoop: parameterized prepared statement prevents SQL Injection (CWE-89)
$stmt = $db->prepare('SELECT id, name, category, price FROM products WHERE category = :category');
$stmt->bindValue(':category', $category, SQLITE3_TEXT);
$result = $stmt->execute();

$rows = [];
if ($result) {
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $rows[] = $row;
    }
}

echo json_encode(['ok' => true, 'category' => $category, 'products' => $rows]);
"""
                return patched, "Replaced string-concatenated SQL query with SQLite3 prepared statement (`bindValue(':category', ..., SQLITE3_TEXT)`)."

            if vtype == "xss":
                patched = """<?php
header('Content-Type: text/html; charset=UTF-8');
$query = $_GET['q'] ?? '';
?>
<!DOCTYPE html>
<html lang="en">
<head><title>Search - ShopSecure</title></head>
<body>
  <h2>Product Search</h2>
  <?php
  // Patched by SecureLoop: HTML output encoding prevents Reflected XSS (CWE-79)
  $safeQuery = htmlspecialchars($query, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
  echo "<div id='results'>Showing results for: " . $safeQuery . "</div>";
  ?>
</body>
</html>
"""
                return patched, "Encoded reflected user input with `htmlspecialchars(..., ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')`."

            if vtype == "command_injection":
                patched = """<?php
header('Content-Type: application/json');
$host = $_GET['host'] ?? 'localhost';

// Patched by SecureLoop: strict hostname allowlist & escapeshellarg prevents Command Injection (CWE-78)
if (!preg_match('/^[a-zA-Z0-9.-]{1,64}$/', $host)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid host parameter']);
    exit;
}

$output = shell_exec("echo Diagnostic target: " . escapeshellarg($host));

echo json_encode(['ok' => true, 'host' => $host, 'output' => trim((string)$output)]);
"""
                return patched, "Added strict hostname regex validation (`^[a-zA-Z0-9.-]{1,64}$`) and `escapeshellarg()` before `shell_exec`."

            if vtype == "path_traversal":
                patched = """<?php
$file = $_GET['file'] ?? 'readme.txt';
$baseDir = realpath(__DIR__ . '/uploads');

// Patched by SecureLoop: basename + realpath directory containment check prevents Path Traversal (CWE-22)
$safeName = basename($file);
$targetPath = $baseDir ? realpath($baseDir . DIRECTORY_SEPARATOR . $safeName) : false;

if (!$baseDir || !$targetPath || strpos($targetPath, $baseDir . DIRECTORY_SEPARATOR) !== 0 || !is_file($targetPath)) {
    http_response_code(403);
    echo "Access denied or file not found";
    exit;
}

header('Content-Type: text/plain');
echo file_get_contents($targetPath);
"""
                return patched, "Enforced `basename()` + `realpath()` prefix containment against `/uploads` before reading file."

            if vtype == "insecure_deserialization":
                patched = """<?php
header('Content-Type: application/json');
$raw = $_GET['token'] ?? $_POST['token'] ?? '';

if ($raw === '') {
    echo json_encode(['ok' => true, 'session' => ['guest' => true]]);
    exit;
}

// Patched by SecureLoop: replaced PHP unserialize() with safe JSON decoding (CWE-502)
$decoded = base64_decode($raw, true);
$session = $decoded !== false ? json_decode($decoded, true) : null;

if (!is_array($session)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid JSON session token']);
    exit;
}

echo json_encode(['ok' => true, 'session' => $session]);
"""
                return patched, "Replaced unsafe `unserialize()` with strict `json_decode(..., true)` and type validation."

            if vtype == "missing_auth":
                patched = """<?php
require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/config.php';
header('Content-Type: application/json');

// Patched by SecureLoop: enforce verified server-side session/bearer auth & deny unauthenticated IDOR (CWE-306)
$authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
$expectedToken = getenv('SECURELOOP_SESSION_SECRET') ?: '';

if ($expectedToken === '' || !preg_match('/^Bearer\\s+(.+)$/', $authHeader, $matches) || !hash_equals($expectedToken, $matches[1])) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'Unauthorized: valid server-issued Bearer token required']);
    exit;
}

$userId = intval($_GET['user_id'] ?? 1);
$db = get_db();
$stmt = $db->prepare('SELECT id, user_id, item, total, shipping_address FROM orders WHERE user_id = :uid');
$stmt->bindValue(':uid', $userId, SQLITE3_INTEGER);
$res = $stmt->execute();

$orders = [];
while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
    $orders[] = $row;
}

echo json_encode([
    'ok' => true,
    'user_id' => $userId,
    'orders' => $orders,
]);
"""
                return patched, "Enforced fail-closed Bearer token verification (`hash_equals`) returning HTTP 401 for unauthenticated or leaked-key requests, and removed metadata proxy exposure."

            if vtype == "hardcoded_secret":
                if rel.endswith(".php"):
                    patched = """<?php
// ShopSecure Demo Configuration (Patched by SecureLoop)
define('APP_NAME', 'ShopSecure Demo (PHP)');
define('DB_PATH', '/tmp/shopsecure.sqlite');

// Patched by SecureLoop: secrets loaded from environment variables instead of hardcoded literals (CWE-798)
$ADMIN_API_KEY = getenv('SHOPSECURE_ADMIN_API_KEY') ?: '';
$JWT_SIGNING_SECRET = getenv('SHOPSECURE_JWT_SECRET') ?: '';
$METADATA_URL = getenv('SHOPSECURE_METADATA_URL') ?: '';
"""
                    return patched, "Replaced hardcoded PHP secrets with `getenv(...)` environment lookups."

        # JavaScript / Node.js / Frontend JS / Infra templates
        if vtype == "hardcoded_secret":
            if rel.startswith("public/"):
                patched = """// ShopSecure / NodePulse Frontend Bundle (Patched by SecureLoop)
// Patched by SecureLoop: removed hardcoded secret from client bundle (CWE-798)
const SECURE_CLIENT_CONFIG = {
  apiBase: "",
  ordersEndpoint: "/api/admin/orders"
};

async function fetchOrders(userId) {
  const res = await fetch(`${SECURE_CLIENT_CONFIG.ordersEndpoint}?user_id=${encodeURIComponent(userId)}`, {
    credentials: "include"
  });
  return res.json();
}
"""
                return patched, f"Removed leaked static API secret from client-side JS bundle `{rel}` and switched to credentialed session requests."
            patched = """// NodePulse Configuration (Patched by SecureLoop)
// Patched by SecureLoop: secrets loaded strictly from environment variables (CWE-798)
module.exports = {
  PORT: process.env.PORT || 8081,
  INTERNAL_SERVICE_TOKEN: process.env.INTERNAL_SERVICE_TOKEN || "",
  DB_ENCRYPTION_KEY: process.env.DB_ENCRYPTION_KEY || "",
  METADATA_ENDPOINT: process.env.METADATA_ENDPOINT || ""
};
"""
            return patched, "Moved hardcoded Node.js configuration secrets to `process.env`."

        if vtype == "sql_injection":
            patched = """const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// Patched by SecureLoop: parameterized SQLite query prevents SQL Injection (CWE-89)
router.get('/', (req, res) => {
  const role = String(req.query.role || 'member');
  const db = getDb();
  try {
    const rows = db.prepare('SELECT id, username, role, email FROM users WHERE role = ?').all(role);
    res.json({ ok: true, role, users: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
"""
            return patched, "Replaced string concatenation in SQL query with parameterized `db.prepare('... WHERE role = ?').all(role)`."

        if vtype == "xss":
            patched = """const express = require('express');
const router = express.Router();

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Patched by SecureLoop: HTML entity escaping prevents Reflected XSS (CWE-79)
router.get('/', (req, res) => {
  const bio = escapeHtml(req.query.bio || 'Security Engineer');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html><html><body><h2>User Profile</h2><div id="bio">${bio}</div></body></html>`);
});

module.exports = router;
"""
            return patched, "Added `escapeHtml()` sanitization before interpolating `req.query.bio` into HTML template."

        if vtype == "command_injection":
            patched = """const express = require('express');
const { execFile } = require('child_process');
const router = express.Router();

// Patched by SecureLoop: hostname allowlist + execFile without shell prevents Command Injection (CWE-78)
router.get('/', (req, res) => {
  const host = String(req.query.host || 'localhost');
  if (!/^[a-zA-Z0-9.-]{1,64}$/.test(host)) {
    return res.status(400).json({ ok: false, error: 'Invalid host parameter' });
  }
  execFile('echo', ['Checking host:', host], (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({ ok: false, error: stderr || err.message });
    }
    res.json({ ok: true, host, output: stdout.trim() });
  });
});

module.exports = router;
"""
            return patched, "Replaced shell-spawning `exec()` with strict regex validation and shell-free `execFile('echo', ['Checking host:', host])`."

        if vtype == "path_traversal":
            patched = """const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

// Patched by SecureLoop: path.basename + realpath containment prevents Path Traversal (CWE-22)
router.get('/', (req, res) => {
  const requested = String(req.query.name || 'welcome.txt');
  const baseDir = path.resolve(__dirname, '../data');
  const safeName = path.basename(requested);
  const targetPath = path.resolve(baseDir, safeName);

  if (!targetPath.startsWith(baseDir + path.sep) || !fs.existsSync(targetPath)) {
    return res.status(403).json({ ok: false, error: 'Access denied or file not found' });
  }
  const content = fs.readFileSync(targetPath, 'utf8');
  res.type('text/plain').send(content);
});

module.exports = router;
"""
            return patched, "Enforced `path.basename()` and `path.resolve()` prefix containment within `../data`."

        if vtype == "insecure_deserialization":
            patched = """const express = require('express');
const router = express.Router();

// Patched by SecureLoop: replaced eval() with strict JSON.parse() (CWE-502)
router.post('/', (req, res) => {
  const raw = (req.body && req.body.payload) || req.query.payload || '{"status":"ok"}';
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') {
      return res.status(400).json({ ok: false, error: 'Payload must be a JSON object' });
    }
    res.json({ ok: true, imported: parsed });
  } catch (err) {
    res.status(400).json({ ok: false, error: 'Invalid JSON payload' });
  }
});

module.exports = router;
"""
            return patched, "Replaced `eval('(' + raw + ')')` with strict `JSON.parse(raw)` object validation."

        if vtype == "missing_auth":
            patched = """const express = require('express');
const crypto = require('crypto');
const { getDb } = require('../db');
const router = express.Router();

// Patched by SecureLoop: fail-closed Bearer token auth prevents Missing Auth / IDOR (CWE-306)
function requireSessionAuth(req, res, next) {
  const expected = process.env.SECURELOOP_SESSION_SECRET || '';
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!expected || !token || token.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: valid Bearer token required' });
  }
  next();
}

router.get('/orders', requireSessionAuth, (req, res) => {
  const userId = parseInt(req.query.user_id || '1', 10);
  const db = getDb();
  const orders = db.prepare('SELECT id, user_id, plan, amount, billing_email FROM orders WHERE user_id = ?').all(userId);
  res.json({ ok: true, user_id: userId, orders });
});

router.get('/cloud-proxy', requireSessionAuth, (req, res) => {
  res.status(403).json({ ok: false, error: 'Metadata proxy disabled by SecureLoop remediation' });
});

module.exports = router;
"""
            return patched, "Added fail-closed `requireSessionAuth` middleware with `crypto.timingSafeEqual` and disabled unauthenticated metadata proxy."

        if vtype == "infra_misconfig":
            if rel.endswith(".json"):
                patched = json.dumps(
                    {
                        "service": "secureloop-remediated",
                        "cors_allow_origin": "https://app.secureloop.local",
                        "imds_v1_enabled": False,
                        "imds_v2_required": True,
                        "storage_bucket": {
                            "name": "secure-private-artifacts",
                            "public_read": False,
                            "acl": "private",
                        },
                    },
                    indent=2,
                )
                return patched, "Hardened cloud config: disabled IMDSv1, restricted CORS origin, and set storage ACL to private."
            if rel.endswith("nginx.conf"):
                patched = re.sub(
                    r'add_header\s+Access-Control-Allow-Origin\s+"\*";',
                    'add_header Access-Control-Allow-Origin "https://app.secureloop.local";',
                    original_code,
                )
                patched = patched.replace("proxy_pass http://169.254.169.254/latest/meta-data/;", "return 403;")
                return patched, "Restricted CORS header to explicit origin and blocked metadata proxy route."

        return original_code, "No automated template available for this finding type."


patch_generator = PatchGenerator()
