#!/usr/bin/env bash
# Start the NOOLAN web UI (Vite dev server, proxies /api to the backend).
#   ./scripts/frontend.sh          # dev server on :5173
#   ./scripts/frontend.sh build    # production build into frontend/dist
set -euo pipefail
cd "$(dirname "$0")/../frontend"

command -v npm >/dev/null || { echo "npm is required for the web UI"; exit 1; }
[ -d node_modules ] || npm install --no-audit --no-fund

case "${1:-dev}" in
  build) exec npm run build ;;
  preview) exec npm run preview ;;
  *) exec npm run dev ;;
esac
