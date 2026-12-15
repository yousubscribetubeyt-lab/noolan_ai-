"""POST /api/terminal - a sandboxed shell for the Terminal page."""
from __future__ import annotations

import asyncio
import re
from pathlib import Path

from fastapi import APIRouter

from ..config import settings
from ..sandbox import relative, resolve_path, run_shell, sandbox_root
from ..schemas import TerminalRequest, TerminalResponse

router = APIRouter()

_CD_RE = re.compile(r"^cd(?:\s+(.*))?$")


def _cwd(raw: str) -> Path:
    try:
        path = resolve_path(raw or ".")
    except ValueError:
        return sandbox_root()
    return path if path.is_dir() else sandbox_root()


@router.post("/api/terminal")
async def terminal(request: TerminalRequest) -> TerminalResponse:
    cwd = _cwd(request.cwd)
    command = request.command.strip()

    match = _CD_RE.match(command)
    if match:
        target = (match.group(1) or "~").strip().strip("'\"")
        if target in {"~", ""}:
            new_cwd = sandbox_root()
        else:
            try:
                new_cwd = resolve_path(target, base=cwd)
            except ValueError as exc:
                return TerminalResponse(error=str(exc), exit=1, cwd=relative(cwd))
        if not new_cwd.is_dir():
            return TerminalResponse(
                error=f"no such directory: {target}", exit=1, cwd=relative(cwd)
            )
        return TerminalResponse(output="", exit=0, cwd=relative(new_cwd))

    exit_code, output = await asyncio.to_thread(
        run_shell, command, cwd, settings.terminal_timeout
    )
    return TerminalResponse(output=output, exit=exit_code, cwd=relative(cwd))
