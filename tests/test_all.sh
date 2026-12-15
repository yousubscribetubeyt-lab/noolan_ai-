#!/usr/bin/env bash
# Full self-test. Needs no model and no GPU.
#   ./tests/test_all.sh
set -uo pipefail
cd "$(dirname "$0")/.."
PY=./.venv/bin/python; [ -x "$PY" ] || PY=python3
PORT=${PORT:-8099}
fail=0

say() { printf "\033[1;36m[test]\033[0m %s\n" "$*"; }
chk() { if eval "$1"; then echo "   ok   $2"; else echo "   FAIL $2"; fail=$((fail+1)); fi; }

say "1. syntax"
$PY -m py_compile agent/agent.py agent/probe.py tests/mock_server.py tests/make_challenge.py \
  $(find backend -name '*.py') \
  && echo "   ok   compile" || { echo "   FAIL compile"; exit 1; }

say "2. demo challenge"
$PY tests/make_challenge.py work/demo >/dev/null && echo "   ok   work/demo created"

say "3. offline pipeline (no LLM)"
CTF_WORK=work/demo $PY agent/agent.py --offline | grep -q "PASS" \
  && echo "   ok   tools + evidence gate" || { echo "   FAIL offline"; fail=$((fail+1)); }

say "4. evidence gate rejects invented flags"
CTF_WORK=work/demo $PY - <<'EOF'
import sys; sys.path.insert(0,'agent')
import agent as A
A.EVIDENCE["text"] = "only real output here"
c1,_ = A.t_submit_flag({"flag": "picoCTF{made_up_12345}"})
A.EVIDENCE["text"] += " picoCTF{real_one}"
c2,_ = A.t_submit_flag({"flag": "picoCTF{real_one}"})
sys.exit(0 if c1 == 1 and c2 == 0 else 1)
EOF
[ $? -eq 0 ] && echo "   ok   invented rejected, real accepted" || { echo "   FAIL evidence"; fail=$((fail+1)); }

say "5. full agent loop against a mock model"
$PY tests/mock_server.py --port "$PORT" >/dev/null 2>&1 &
MPID=$!
trap 'kill $MPID 2>/dev/null' EXIT
for _ in $(seq 1 20); do curl -sf "http://127.0.0.1:$PORT/v1/models" >/dev/null && break; sleep 0.3; done

LLM_BASE="http://127.0.0.1:$PORT/v1" LLM_MODEL=mock CTF_WORK=work/demo \
  $PY agent/agent.py --task "Recover the flag." --steps 8 > logs/selftest.log 2>&1
grep -q "SOLVED" logs/selftest.log && echo "   ok   loop reached submit_flag" \
  || { echo "   FAIL loop (see logs/selftest.log)"; fail=$((fail+1)); }
chk '[ -f work/demo/flag.txt ] && grep -q "picoCTF{" work/demo/flag.txt' "flag written to work/demo/flag.txt"

say "6. backend API (fastapi, mock model)"
if $PY -c "import fastapi" >/dev/null 2>&1; then
  PYTHONPATH=backend $PY -m unittest discover -s backend/tests -p 'test_*.py' \
    > logs/backend_test.log 2>&1 \
    && echo "   ok   backend endpoints + SSE" \
    || { echo "   FAIL backend (see logs/backend_test.log)"; fail=$((fail+1)); }
else
  echo "   skip fastapi not installed"
fi

echo
[ "$fail" -eq 0 ] && echo "ALL TESTS PASSED" || echo "$fail TEST(S) FAILED"
exit "$fail"
