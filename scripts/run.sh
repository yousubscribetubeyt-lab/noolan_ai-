#!/usr/bin/env bash
# Run the agent.
#   ./run.sh --offline                                  # test tools, no model
#   ./run.sh --task "recover the flag from chall.png"
#   ./run.sh --task-file work/c1/README.txt --category rev --steps 40 --verbose
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
source ./config.env

[ -x ./.venv/bin/python ] || { echo "run ./setup.sh first (no .venv)"; exit 1; }

export LLM_BASE LLM_MODEL LLM_NO_THINK MAX_STEPS
export CTF_WORK="${CTF_WORK:-$PWD/work}"
export CTF_LOGS="${CTF_LOGS:-$PWD/logs}"

exec ./.venv/bin/python agent/agent.py "$@"
