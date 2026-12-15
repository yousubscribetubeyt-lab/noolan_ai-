"""Workspace endpoints: health check and source export."""
from __future__ import annotations

import os
import tempfile
import zipfile
from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from .. import __version__
from ..config import settings
from ..llm import endpoint_status
from ..schemas import HealthResponse

router = APIRouter()

_EXCLUDED_DIRS = {
    ".git",
    ".venv",
    "node_modules",
    "dist",
    "models",
    "work",
    "logs",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
}
_MAX_FILE_BYTES = 20 * 1024 * 1024


@router.get("/api/health")
async def health() -> HealthResponse:
    reachable, models = await endpoint_status()
    return HealthResponse(
        status="ok",
        model=settings.llm_model,
        llm_base=settings.llm_base,
        model_reachable=reachable,
        loaded_models=models,
        sandbox=str(settings.sandbox),
        version=__version__,
    )


def _source_files(root: Path):
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        relative = path.relative_to(root)
        if any(part in _EXCLUDED_DIRS for part in relative.parts):
            continue
        if path.suffix == ".gguf":
            continue
        try:
            if path.stat().st_size > _MAX_FILE_BYTES:
                continue
        except OSError:
            continue
        yield path, relative


@router.get("/api/export-zip")
def export_zip() -> FileResponse:
    settings.logs.mkdir(parents=True, exist_ok=True)
    handle = tempfile.NamedTemporaryFile(
        suffix=".zip", prefix="noolan-src-", dir=settings.logs, delete=False
    )
    handle.close()
    with zipfile.ZipFile(handle.name, "w", zipfile.ZIP_DEFLATED) as archive:
        for path, relative in _source_files(settings.root):
            archive.write(path, relative.as_posix())
    return FileResponse(
        handle.name,
        filename="noolan-ai.zip",
        media_type="application/zip",
        background=BackgroundTask(os.unlink, handle.name),
    )
