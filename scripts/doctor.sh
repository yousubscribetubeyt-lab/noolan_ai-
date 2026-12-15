#!/usr/bin/env bash
# Environment check: GPU, RAM, disk, model, server, CTF tools.
set -uo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
source ./config.env

ok=0; bad=0
pass() { printf "  \033[32mok\033[0m   %s\n" "$*"; ok=$((ok+1)); }
fail() { printf "  \033[31mFAIL\033[0m %s\n" "$*"; bad=$((bad+1)); }

echo "== GPU =="
if command -v nvidia-smi >/dev/null; then
  nvidia-smi --query-gpu=name,memory.total,memory.used --format=csv,noheader | sed 's/^/  /' && pass "nvidia driver"
else fail "nvidia-smi missing"; fi

echo "== RAM =="
AVAIL=$(awk '/MemAvailable/{printf "%d", $2/1024}' /proc/meminfo)
[ "$AVAIL" -ge 14000 ] && pass "available ${AVAIL} MiB (need ~14000 for IQ4_XS)" \
                       || fail "available ${AVAIL} MiB — close apps or use QUANT=IQ3_M"

echo "== disk =="
FREE=$(df -BG --output=avail . | tail -1 | tr -dc '0-9')
[ "$FREE" -ge 40 ] && pass "${FREE} GB free" || fail "only ${FREE} GB free"

echo "== model =="
GGUF="models/qwen3-coder-30b-abliterated-${QUANT}.gguf"
if [ -f "$GGUF" ]; then pass "$GGUF ($(du -h "$GGUF" | cut -f1))"; else fail "missing $GGUF (run ./setup.sh)"; fi

echo "== server =="
if curl -sf "$LLM_BASE/models" >/dev/null 2>&1; then pass "$LLM_BASE reachable"; else fail "$LLM_BASE down (run ./serve.sh)"; fi

echo "== ctf tools =="
missing=""
for t in file strings xxd binwalk exiftool nmap nc gdb objdump r2 tshark zsteg steghide; do
  command -v "$t" >/dev/null || missing="$missing $t"
done
[ -z "$missing" ] && pass "all present" || echo "  warn missing:$missing"

echo "== python =="
[ -x ./.venv/bin/python ] && pass ".venv present" || fail ".venv missing (run ./setup.sh)"

echo
echo "summary: $ok ok, $bad failed"
[ "$bad" -eq 0 ]
