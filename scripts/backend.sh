#!/usr/bin/env bash
# Start the NOOLAN backend (FastAPI + SSE bridge to the local model).
#   ./scripts/backend.sh            # foreground on :8000
#   ./scripts/backend.sh --reload   # auto-reload for development
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
source ./config.env

[ -x ./.venv/bin/python ] || { echo "run ./scripts/setup.sh first (no .venv)"; exit 1; }

export LLM_BASE LLM_MODEL LLM_NO_THINK MAX_STEPS BACKEND_PORT BACKEND_HOST
export CTF_WORK="${CTF_WORK:-$PWD/work}" CTF_LOGS="${CTF_LOGS:-$PWD/logs}"
exec ./.venv/bin/python -m uvicorn noolan_server.main:app \
  --app-dir backend \
  --host "${BACKEND_HOST:-127.0.0.1}" \
  --port "${BACKEND_PORT:-8000}" \
  "$@"
