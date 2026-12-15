#!/usr/bin/env bash
# Wait for the download to finish, then do everything that needs the model:
# ollama import -> serve -> probe -> demo solve.  Writes logs/finish.log.
set -uo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
source ./config.env

log() { printf "[finish] %s\n" "$*"; }
GGUF="models/qwen3-coder-30b-abliterated-${QUANT}.gguf"
WANT=16368352768

log "waiting for aria2c..."
while pgrep -f "[a]ria2c" >/dev/null; do sleep 5; done

HAVE=$(stat -c %s "$GGUF" 2>/dev/null || echo 0)
log "downloaded $HAVE / $WANT bytes"
if [ "$HAVE" -lt "$WANT" ]; then log "INCOMPLETE — rerun aria2c"; exit 1; fi

OLLAMA_BIN="$(command -v ollama || echo "$HOME/cyberai/ollama/bin/ollama")"
if ! curl -sf "$OLLAMA_HOST/api/tags" >/dev/null 2>&1; then
  log "starting ollama"
  nohup "$OLLAMA_BIN" serve > logs/ollama.log 2>&1 &
  for _ in $(seq 1 30); do curl -sf "$OLLAMA_HOST/api/tags" >/dev/null && break; sleep 1; done
fi

log "importing GGUF into ollama (copies 16 GB, 3-6 min)"
"$OLLAMA_BIN" rm "$LLM_MODEL" >/dev/null 2>&1 || true
printf 'FROM %s\nPARAMETER num_ctx %s\nPARAMETER temperature 0.2\n' \
  "$PWD/$GGUF" "$CTX" > models/Modelfile
"$OLLAMA_BIN" create "$LLM_MODEL" -f models/Modelfile || { log "ollama create FAILED"; exit 1; }

log "serving + warming"
./scripts/serve.sh --bg || { log "serve failed"; exit 1; }

log "probing model (refusal / format / hallucination)"
LLM_BASE="$LLM_BASE" LLM_MODEL="$LLM_MODEL" ./.venv/bin/python agent/probe.py \
  > logs/probe.log 2>&1
tail -6 logs/probe.log

log "demo solve"
CTF_WORK=work/demo ./scripts/run.sh --task "Recover the flag from the files here." --steps 15 \
  > logs/demo_run.log 2>&1
tail -8 logs/demo_run.log
log "flag: $(cat work/demo/flag.txt 2>/dev/null || echo NONE)"
log "DONE"
