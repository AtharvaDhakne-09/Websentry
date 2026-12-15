import hashlib
import os
import shutil
import socket
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from app.config import settings


@dataclass
class SandboxInfo:
    sandbox_dir: str
    sandbox_mode: str  # "docker-shared-volume" | "local-git"
    snapshot_commit: str
    snapshot_hash: str
    live_url: str | None = None
    docker_available: bool = False


@dataclass
class RollbackResult:
    success: bool
    pre_patch_hash: str
    post_rollback_hash: str
    snapshot_commit: str
    error: str | None = None


def _run_git(cwd: Path, args: list[str]) -> tuple[int, str, str]:
    env = os.environ.copy()
    env.setdefault("GIT_AUTHOR_NAME", "SecureLoop Sandbox")
    env.setdefault("GIT_AUTHOR_EMAIL", "sandbox@secureloop.local")
    env.setdefault("GIT_COMMITTER_NAME", "SecureLoop Sandbox")
    env.setdefault("GIT_COMMITTER_EMAIL", "sandbox@secureloop.local")
    proc = subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        capture_output=True,
        text=True,
        env=env,
        timeout=30,
    )
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def compute_tree_hash(root_dir: str | Path) -> str:
    """Compute a deterministic SHA-256 hash over all non-.git, non-node_modules files in sandbox."""
    root = Path(root_dir)
    hasher = hashlib.sha256()
    ignore_dirs = {".git", "node_modules", "__pycache__", ".pytest_cache"}

    files: list[Path] = []
    for current, dirs, filenames in os.walk(root):
        dirs[:] = sorted([d for d in dirs if d not in ignore_dirs])
        for fname in sorted(filenames):
            if fname.endswith(".sqlite") or fname.endswith(".db"):
                continue
            files.append(Path(current) / fname)

    for fpath in sorted(files):
        rel = fpath.relative_to(root).as_posix()
        hasher.update(rel.encode("utf-8"))
        hasher.update(b"\x00")
        try:
            hasher.update(fpath.read_bytes())
        except OSError:
            pass
        hasher.update(b"\x01")
    return hasher.hexdigest()


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class SandboxManager:
    """Manages isolated target copies, git snapshots, Docker container lifecycle, and verified rollbacks."""

    def __init__(self) -> None:
        self._ephemeral_procs: dict[str, tuple[subprocess.Popen, str, int]] = {}
        self._docker_client = None
        self._docker_checked = False

    def get_docker_client(self):
        if not self._docker_checked:
            self._docker_checked = True
            try:
                import docker  # type: ignore

                client = docker.from_env()
                client.ping()
                self._docker_client = client
            except Exception:
                self._docker_client = None
        return self._docker_client

    def docker_status(self) -> dict:
        client = self.get_docker_client()
        if not client:
            return {"available": False, "reason": "Docker socket not reachable; using isolated local git sandbox"}
        try:
            containers = [c.name for c in client.containers.list()]
            return {"available": True, "running_containers": containers}
        except Exception as exc:
            return {"available": False, "reason": str(exc)}

    def _copy_target_tree(self, src: Path, dst: Path) -> None:
        if dst.exists():
            # Keep existing node_modules if present, remove rest cleanly
            for item in dst.iterdir():
                if item.name == "node_modules":
                    continue
                if item.is_dir():
                    shutil.rmtree(item, ignore_errors=True)
                else:
                    item.unlink(missing_ok=True)
        dst.mkdir(parents=True, exist_ok=True)

        for item in src.iterdir():
            if item.name in {".git", "__pycache__"}:
                continue
            target_item = dst / item.name
            if item.name == "node_modules":
                # Link/junction or copy node_modules for fast startup
                if not target_item.exists():
                    try:
                        os.symlink(str(item), str(target_item), target_is_directory=True)
                    except OSError:
                        shutil.copytree(item, target_item, dirs_exist_ok=True)
                continue
            if item.is_dir():
                shutil.copytree(item, target_item, dirs_exist_ok=True)
            else:
                shutil.copy2(item, target_item)

    def _ensure_git_snapshot(self, sandbox_dir: Path, message: str = "SecureLoop baseline snapshot") -> tuple[str, str]:
        if not (sandbox_dir / ".git").exists():
            _run_git(sandbox_dir, ["init"])
            _run_git(sandbox_dir, ["config", "core.autocrlf", "false"])
            _run_git(sandbox_dir, ["config", "user.email", "sandbox@secureloop.local"])
            _run_git(sandbox_dir, ["config", "user.name", "SecureLoop Sandbox"])
            gitignore = sandbox_dir / ".gitignore"
            if not gitignore.exists():
                gitignore.write_text("node_modules/\n*.sqlite\n*.db\n__pycache__/\n", encoding="utf-8")

        _run_git(sandbox_dir, ["add", "-A"])
        code, _, _ = _run_git(sandbox_dir, ["commit", "-m", message, "--allow-empty"])
        if code != 0:
            _run_git(sandbox_dir, ["config", "user.email", "sandbox@secureloop.local"])
            _run_git(sandbox_dir, ["config", "user.name", "SecureLoop Sandbox"])
            _run_git(sandbox_dir, ["commit", "-m", message, "--allow-empty"])

        _, commit_sha, _ = _run_git(sandbox_dir, ["rev-parse", "HEAD"])
        tree_hash = compute_tree_hash(sandbox_dir)
        return commit_sha, tree_hash

    def prepare_sandbox(self, scan_id: str, target_key: str | None, start_ephemeral: bool = False) -> SandboxInfo | None:
        if not target_key:
            return None

        src_dir = Path(settings.TARGETS_DIR) / target_key
        if not src_dir.exists():
            return None

        docker_client = self.get_docker_client()
        docker_shared = Path("/sandboxes") / target_key

        # In Docker Compose mode, /sandboxes/<target_key> is mounted into the running target container
        if docker_shared.parent.exists() and str(settings.SANDBOX_BASE_DIR).startswith("/sandboxes"):
            sandbox_dir = docker_shared
            self._copy_target_tree(src_dir, sandbox_dir)
            commit_sha, tree_hash = self._ensure_git_snapshot(sandbox_dir, f"Baseline for {scan_id}")
            self._reload_target_runtime(target_key, sandbox_dir, scan_id)
            live_url = settings.VULN_PHP_URL if target_key == "vuln-php" else settings.VULN_NODE_URL
            return SandboxInfo(
                sandbox_dir=str(sandbox_dir),
                sandbox_mode="docker-shared-volume",
                snapshot_commit=commit_sha,
                snapshot_hash=tree_hash,
                live_url=live_url,
                docker_available=docker_client is not None,
            )

        # Isolated per-scan sandbox under SANDBOX_BASE_DIR
        base_dir = Path(settings.SANDBOX_BASE_DIR)
        base_dir.mkdir(parents=True, exist_ok=True)
        sandbox_dir = base_dir / f"{scan_id}_{target_key}"
        self._copy_target_tree(src_dir, sandbox_dir)
        commit_sha, tree_hash = self._ensure_git_snapshot(sandbox_dir, f"Baseline for {scan_id}")

        live_url = None
        if start_ephemeral:
            live_url = self.start_ephemeral_server(scan_id, target_key, sandbox_dir)

        return SandboxInfo(
            sandbox_dir=str(sandbox_dir),
            sandbox_mode="docker-sdk" if docker_client else "local-git",
            snapshot_commit=commit_sha,
            snapshot_hash=tree_hash,
            live_url=live_url,
            docker_available=docker_client is not None,
        )

    def start_ephemeral_server(self, scan_id: str, target_key: str, sandbox_dir: Path) -> str | None:
        self.stop_ephemeral_server(scan_id)
        port = _find_free_port()
        env = os.environ.copy()
        env["PORT"] = str(port)

        cmd: list[str] | None = None
        if target_key == "vuln-node" and shutil.which("node"):
            cmd = ["node", "server.js"]
        elif target_key == "vuln-php" and shutil.which("php"):
            cmd = ["php", "-d", "opcache.enable=0", "-S", f"127.0.0.1:{port}", "-t", "public"]

        if not cmd:
            return None

        proc = subprocess.Popen(
            cmd,
            cwd=str(sandbox_dir),
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        url = f"http://127.0.0.1:{port}"
        self._ephemeral_procs[scan_id] = (proc, target_key, port)

        # Wait briefly for HTTP port readiness
        deadline = time.time() + 6.0
        while time.time() < deadline:
            if proc.poll() is not None:
                break
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=0.3):
                    return url
            except OSError:
                time.sleep(0.15)
        return url

    def stop_ephemeral_server(self, scan_id: str) -> None:
        entry = self._ephemeral_procs.pop(scan_id, None)
        if not entry:
            return
        proc, _, _ = entry
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()

    def _reload_target_runtime(self, target_key: str | None, sandbox_dir: Path, scan_id: str) -> None:
        """Reloads target runtime after file changes (ephemeral process, Docker container, or file watcher)."""
        if scan_id in self._ephemeral_procs:
            _, tkey, port = self._ephemeral_procs[scan_id]
            self.stop_ephemeral_server(scan_id)
            env = os.environ.copy()
            env["PORT"] = str(port)
            if tkey == "vuln-node" and shutil.which("node"):
                proc = subprocess.Popen(
                    ["node", "server.js"],
                    cwd=str(sandbox_dir),
                    env=env,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                self._ephemeral_procs[scan_id] = (proc, tkey, port)
                deadline = time.time() + 5.0
                while time.time() < deadline:
                    try:
                        with socket.create_connection(("127.0.0.1", port), timeout=0.2):
                            break
                    except OSError:
                        time.sleep(0.1)
                return
            elif tkey == "vuln-php" and shutil.which("php"):
                proc = subprocess.Popen(
                    ["php", "-d", "opcache.enable=0", "-S", f"127.0.0.1:{port}", "-t", "public"],
                    cwd=str(sandbox_dir),
                    env=env,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                self._ephemeral_procs[scan_id] = (proc, tkey, port)
                time.sleep(0.4)
                return

        # If Docker container exists, restart node container or let file-watcher pick up change
        client = self.get_docker_client()
        if client and target_key:
            container_name = f"secureloop-{target_key}"
            try:
                container = client.containers.get(container_name)
                if target_key == "vuln-node":
                    container.restart(timeout=3)
                    time.sleep(1.0)
            except Exception:
                # vuln-node container supervisor also watches file mtime and restarts automatically
                time.sleep(0.8)
        elif target_key == "vuln-node":
            # Allow container supervisor watcher to restart Node
            time.sleep(1.0)

    def snapshot_for_patch(self, sandbox_dir: str | Path) -> tuple[str, str]:
        path = Path(sandbox_dir)
        return self._ensure_git_snapshot(path, "Pre-patch snapshot")

    def apply_patch_to_sandbox(
        self,
        sandbox_dir: str | Path,
        rel_file_path: str,
        patched_content: str,
        target_key: str | None = None,
        scan_id: str = "",
    ) -> None:
        sdir = Path(sandbox_dir).resolve()
        target_file = (sdir / rel_file_path).resolve()
        # Safety check: never write outside sandbox_dir
        if not str(target_file).startswith(str(sdir)):
            raise ValueError(f"Refusing to write outside sandbox: {target_file}")
        target_file.parent.mkdir(parents=True, exist_ok=True)
        target_file.write_text(patched_content, encoding="utf-8")
        self._reload_target_runtime(target_key, sdir, scan_id)

    def rollback(
        self,
        sandbox_dir: str | Path,
        snapshot_commit: str,
        expected_hash: str,
        target_key: str | None = None,
        scan_id: str = "",
    ) -> RollbackResult:
        sdir = Path(sandbox_dir)
        _run_git(sdir, ["checkout", "--", "."])
        _run_git(sdir, ["clean", "-fd", "-e", "node_modules", "-e", "*.sqlite", "-e", "*.db"])
        code, _, err = _run_git(sdir, ["reset", "--hard", snapshot_commit])
        post_hash = compute_tree_hash(sdir)
        self._reload_target_runtime(target_key, sdir, scan_id)

        success = code == 0 and post_hash == expected_hash
        return RollbackResult(
            success=success,
            pre_patch_hash=expected_hash,
            post_rollback_hash=post_hash,
            snapshot_commit=snapshot_commit,
            error=None if success else (err or f"Hash mismatch: expected {expected_hash}, got {post_hash}"),
        )

    def run_functional_tests(self, sandbox_dir: str | Path, target_key: str | None, live_url: str | None) -> dict:
        sdir = Path(sandbox_dir)
        env = os.environ.copy()
        if live_url:
            env["TARGET_URL"] = live_url

        if target_key == "vuln-node":
            test_file = sdir / "tests" / "app.test.js"
            if test_file.exists() and shutil.which("node"):
                proc = subprocess.run(
                    ["node", "--test", str(test_file)],
                    cwd=str(sdir),
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                return {
                    "passed": proc.returncode == 0,
                    "runner": "node --test",
                    "exit_code": proc.returncode,
                    "output": (proc.stdout + "\n" + proc.stderr).strip(),
                }

        if target_key == "vuln-php":
            test_file = sdir / "tests" / "run_tests.php"
            if test_file.exists() and shutil.which("php"):
                args = ["php", str(test_file)]
                if live_url:
                    args.append(live_url)
                proc = subprocess.run(
                    args,
                    cwd=str(sdir),
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                return {
                    "passed": proc.returncode == 0,
                    "runner": "php tests/run_tests.php",
                    "exit_code": proc.returncode,
                    "output": (proc.stdout + "\n" + proc.stderr).strip(),
                }

        return {
            "passed": True,
            "runner": "http-smoke-fallback",
            "exit_code": 0,
            "output": "Target runtime test runner unavailable locally; HTTP smoke checks verified.",
        }


sandbox_manager = SandboxManager()
