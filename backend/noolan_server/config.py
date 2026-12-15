"""Central configuration for the NOOLAN backend.

Every value can be overridden with an environment variable (the start scripts
source ``config.env`` and export them). Defaults match a stock checkout.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


@dataclass(frozen=True)
class Settings:
    root: Path
    llm_base: str
    llm_model: str
    llm_no_think: bool
    sandbox: Path
    logs: Path
    frontend_dist: Path
    agent_max_steps: int
    terminal_timeout: int
    chat_max_tokens: int
    max_context_chars: int
    backend_host: str
    backend_port: int


def load_settings() -> Settings:
    root = PROJECT_ROOT
    sandbox = Path(os.environ.get("CTF_WORK", root / "work")).expanduser().resolve()
    logs = Path(os.environ.get("CTF_LOGS", root / "logs")).expanduser().resolve()
    return Settings(
        root=root,
        llm_base=os.environ.get("LLM_BASE", "http://127.0.0.1:11434/v1").rstrip("/"),
        llm_model=os.environ.get("LLM_MODEL", "noolan-coder-abl"),
        llm_no_think=os.environ.get("LLM_NO_THINK", "0") == "1",
        sandbox=sandbox,
        logs=logs,
        frontend_dist=root / "frontend" / "dist",
        agent_max_steps=_int("AGENT_MAX_STEPS", 15),
        terminal_timeout=_int("TERMINAL_TIMEOUT", 45),
        chat_max_tokens=_int("CHAT_MAX_TOKENS", 1600),
        max_context_chars=_int("MAX_CONTEXT_CHARS", 45000),
        backend_host=os.environ.get("BACKEND_HOST", "127.0.0.1"),
        backend_port=_int("BACKEND_PORT", 8000),
    )


settings = load_settings()
