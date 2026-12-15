from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_repo_root() -> Path:
    # backend/app/config.py -> repo root
    here = Path(__file__).resolve()
    if (here.parent.parent.parent / "targets").exists():
        return here.parent.parent.parent
    return here.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SECURELOOP_", env_file=".env", extra="ignore")

    APP_NAME: str = "SecureLoop"
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/secureloop.db"

    LLM_PROVIDER: str = "openai"  # openai | anthropic
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"
    LLM_BASE_URL: str = ""

    TARGETS_DIR: str = str(_default_repo_root() / "targets")
    SANDBOX_BASE_DIR: str = str(_default_repo_root() / "backend" / "data" / "sandboxes")
    SEMGREP_RULES_PATH: str = str(_default_repo_root() / "backend" / "semgrep_rules" / "secureloop-rules.yml")

    # Bundled target live URLs (override in docker-compose)
    VULN_PHP_URL: str = "http://127.0.0.1:8080"
    VULN_NODE_URL: str = "http://127.0.0.1:8081"

    MAX_DAST_RPS: float = 10.0
    ALLOW_ARBITRARY_URLS: bool = True
    MAX_PATCH_RETRIES: int = 3


settings = Settings()
