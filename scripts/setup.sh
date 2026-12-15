#!/usr/bin/env bash
# NOOLAN setup — installs deps, downloads the abliterated model, registers it
# with Ollama. Re-runnable; resumes partial downloads.
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p models work logs
# shellcheck disable=SC1091
source ./config.env

log() { printf "\033[1;36m[noolan]\033[0m %s\n" "$*"; }
die() { printf "\033[1;31m[error]\033[0m %s\n" "$*"; exit 1; }
as_root() { if [ -n "${SUDO_PASS:-}" ]; then echo "$SUDO_PASS" | sudo -S "$@"; else sudo "$@"; fi; }
export DEBIAN_FRONTEND=noninteractive

OLLAMA_BIN="$(command -v ollama || true)"
[ -z "$OLLAMA_BIN" ] && [ -x "$HOME/cyberai/ollama/bin/ollama" ] && OLLAMA_BIN="$HOME/cyberai/ollama/bin/ollama"

# ---------------------------------------------------------------- 1. system deps
if [ "${SKIP_APT:-0}" != "1" ]; then
  log "installing system packages (sudo)"
  as_root apt-get update -qq
  as_root apt-get install -y -qq curl jq unzip python3-venv python3-pip \
    file xxd binwalk exiftool pngcheck nmap netcat-openbsd socat \
    strace ltrace gdb binutils steghide foremost tshark ruby || true
  # zsteg is a ruby gem, not an apt package
  if ! command -v zsteg >/dev/null && [ ! -x "$HOME/.local/bin/zsteg" ]; then
    gem install --user-install zsteg >/dev/null 2>&1 || true
    mkdir -p "$HOME/.local/bin"
    cat > "$HOME/.local/bin/zsteg" <<'ZEOF'
#!/usr/bin/env bash
Z=$(ls -d "$HOME"/.local/share/gem/ruby/*/gems/zsteg-*/bin/zsteg 2>/dev/null | head -1)
[ -n "$Z" ] || { echo "zsteg missing: gem install --user-install zsteg" >&2; exit 1; }
exec "$Z" "$@"
ZEOF
    chmod +x "$HOME/.local/bin/zsteg"
  fi
fi

# ---------------------------------------------------------------- 2. python env
log "python venv + packages"
[ -d .venv ] || python3 -m venv .venv
./.venv/bin/pip install -q --upgrade pip setuptools wheel
./.venv/bin/pip install -q requests ddgs trafilatura beautifulsoup4

# filebytes (a pwntools dep) has a setup.py that breaks on Python >= 3.12:
#   `ast.Str` was removed, and `ast.Constant` has `.value` not `.s`.
if ! ./.venv/bin/python -c "import filebytes" >/dev/null 2>&1; then
  log "patching filebytes for python $(python3 -V | cut -d' ' -f2)"
  FB=/tmp/noolan-filebytes; rm -rf "$FB"; mkdir -p "$FB"
  URL=$(curl -s https://pypi.org/pypi/filebytes/json \
        | python3 -c 'import sys,json;d=json.load(sys.stdin);print([u["url"] for u in d["urls"] if u["packagetype"]=="sdist"][0])')
  curl -sL "$URL" | tar xz -C "$FB"
  sed -i 's/ast\.Str/ast.Constant/; s/e\.value\.s/e.value.value/' "$FB"/filebytes-*/setup.py
  ./.venv/bin/pip install -q --no-build-isolation "$FB"/filebytes-*/ \
    || die "filebytes patch failed"
fi

./.venv/bin/pip install -q pwntools z3-solver pycryptodome capstone ropper pyelftools
./.venv/bin/pip install -q -r backend/requirements.txt

# ---------------------------------------------------------------- 2b. frontend
if command -v npm >/dev/null; then
  log "frontend packages (npm)"
  ( cd frontend && npm install --no-audit --no-fund >/dev/null )
else
  log "npm not found — the web UI will not build (the CLI agent still works)"
fi

# ---------------------------------------------------------------- 3. model download
GGUF="models/qwen3-coder-30b-abliterated-${QUANT}.gguf"
URL="https://huggingface.co/$GGUF_REPO/resolve/main/${GGUF_BASE}-${QUANT}.gguf"

remote_size() {
  curl -sIL "$URL" 2>/dev/null | awk 'tolower($1)=="content-length:"{v=$2} END{print v}' | tr -d '\r'
}
HAVE=$(stat -c %s "$GGUF" 2>/dev/null || echo 0)
WANT=$(remote_size)
[ -z "$WANT" ] && WANT=0

if [ "$WANT" -gt 0 ] && [ "$HAVE" -ge "$WANT" ]; then
  log "model complete: $GGUF ($(du -h "$GGUF" | cut -f1))"
else
  if [ "$HAVE" -gt 0 ]; then
    log "partial file: $(( HAVE / 1000000 )) MB of $(( WANT / 1000000 )) MB -> resuming"
  else
    log "measuring download speed..."
    BPS=$(curl -sL --max-time 10 -o /dev/null -w '%{speed_download}' "$URL" || echo 0)
    MBPS=$(awk -v b="${BPS:-0}" 'BEGIN{printf "%.1f", b/1048576}')
    log "~${MBPS} MB/s  ->  ${QUANT} needs ~$(( WANT / 1000000 / (${MBPS%.*} + 1) / 60 )) min"
  fi
  log "downloading ${GGUF_BASE}-${QUANT}.gguf (resumable)"
  curl -L -C - --retry 5 --retry-delay 3 --progress-bar -o "$GGUF" "$URL" \
    || die "download interrupted — re-run ./setup.sh to resume"
  HAVE=$(stat -c %s "$GGUF" 2>/dev/null || echo 0)
  if [ "$WANT" -gt 0 ] && [ "$HAVE" -lt "$WANT" ]; then
    die "incomplete file ($HAVE / $WANT) — re-run ./setup.sh to resume"
  fi
  log "download complete: $(du -h "$GGUF" | cut -f1)"
fi

# ---------------------------------------------------------------- 4. ollama model
if [ -n "$OLLAMA_BIN" ]; then
  if ! curl -sf "$OLLAMA_HOST/api/tags" >/dev/null 2>&1; then
    log "starting ollama"
    nohup "$OLLAMA_BIN" serve > logs/ollama.log 2>&1 &
    for _ in $(seq 1 30); do curl -sf "$OLLAMA_HOST/api/tags" >/dev/null && break; sleep 1; done
  fi
  if ! "$OLLAMA_BIN" list 2>/dev/null | awk '{print $1}' | sed 's/:latest$//' | grep -qx "$LLM_MODEL"; then
    log "registering $LLM_MODEL (imports the GGUF, one-time copy)"
    "$OLLAMA_BIN" rm "$LLM_MODEL" >/dev/null 2>&1 || true
    cat > models/Modelfile <<EOF
FROM $(cd models && pwd)/$(basename "$GGUF")
PARAMETER num_ctx $CTX
PARAMETER temperature 0.2
EOF
    "$OLLAMA_BIN" create "$LLM_MODEL" -f models/Modelfile || die "ollama create failed"
  else
    log "ollama model present: $LLM_MODEL"
  fi
else
  log "ollama not found — the agent still works against any OpenAI-compatible /v1"
fi

# ---------------------------------------------------------------- 5. verify
log "running doctor"
./scripts/doctor.sh || true
log "done.  next:  ./scripts/serve.sh   then   ./scripts/run.sh --offline   then   ./scripts/run.sh --task '...'"
