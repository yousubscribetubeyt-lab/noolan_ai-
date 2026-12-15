#!/usr/bin/env bash
# Start the inference server and keep it in the foreground.
#   ./serve.sh          # foreground (ctrl-c stops)
#   ./serve.sh --bg     # background
set -uo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
source ./config.env

OLLAMA_BIN="$(command -v ollama || true)"
[ -z "$OLLAMA_BIN" ] && [ -x "$HOME/cyberai/ollama/bin/ollama" ] && OLLAMA_BIN="$HOME/cyberai/ollama/bin/ollama"
[ -z "$OLLAMA_BIN" ] && { echo "ollama not installed; set LLM_BASE to any OpenAI /v1 server"; exit 1; }

up() { curl -sf "$OLLAMA_HOST/api/tags" >/dev/null 2>&1; }

if ! up; then
  echo "starting ollama on $OLLAMA_HOST"
  if [ "${1:-}" = "--bg" ]; then
    nohup "$OLLAMA_BIN" serve > logs/ollama.log 2>&1 &
  else
    "$OLLAMA_BIN" serve > logs/ollama.log 2>&1 &
    OLPID=$!
  fi
  for _ in $(seq 1 30); do up && break; sleep 1; done
fi

if ! "$OLLAMA_BIN" list 2>/dev/null | awk '{print $1}' | sed 's/:latest$//' | grep -qx "$LLM_MODEL"; then
  echo "model '$LLM_MODEL' missing -> run ./setup.sh first"; exit 1
fi

echo "ready:  $LLM_MODEL  ctx=$CTX  ->  $LLM_BASE"
curl -s "$LLM_BASE/models" | head -c 300; echo

# warm the model so the first agent turn is not 40 s of loading
echo "warming up..."
curl -s "$LLM_BASE/chat/completions" -H 'Content-Type: application/json' \
  -d "{\"model\":\"$LLM_MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}],\"max_tokens\":4}" \
  >/dev/null && echo "warm."

if [ "${1:-}" != "--bg" ]; then
  echo "serving (ctrl-c to stop)"
  if [ -n "${OLPID:-}" ]; then wait "$OLPID"; else sleep infinity; fi
fi
