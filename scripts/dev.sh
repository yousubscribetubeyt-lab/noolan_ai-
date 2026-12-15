#!/usr/bin/env bash
# Run backend + frontend together for development (Ctrl-C stops both).
# The model server is separate:  ./scripts/serve.sh --bg
set -uo pipefail
cd "$(dirname "$0")/.."

( ./scripts/backend.sh ) &
BACKEND_PID=$!
trap 'kill "$BACKEND_PID" 2>/dev/null' EXIT INT TERM

./scripts/frontend.sh
