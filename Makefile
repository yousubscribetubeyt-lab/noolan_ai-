# NOOLAN - local CTF agent + web UI
#
# make setup      install everything (system deps, venv, model, npm)
# make serve      start the local model server
# make backend    start the API bridge (http://127.0.0.1:8000)
# make frontend   start the web UI   (http://127.0.0.1:5173)
# make dev        backend + frontend together
# make agent TASK="recover the flag"   run the CLI agent
# make test       full self-test (no model needed)
# make doctor     environment check

SHELL := /bin/bash
TASK ?=

.PHONY: setup serve backend frontend dev agent offline test doctor build clean

setup:
	./scripts/setup.sh

serve:
	./scripts/serve.sh --bg

backend:
	./scripts/backend.sh

frontend:
	./scripts/frontend.sh

dev:
	./scripts/dev.sh

agent:
	@test -n "$(TASK)" || { echo 'usage: make agent TASK="recover the flag"'; exit 1; }
	./scripts/run.sh --task "$(TASK)"

offline:
	./scripts/run.sh --offline

test:
	./tests/test_all.sh

doctor:
	./scripts/doctor.sh

build:
	./scripts/frontend.sh build

clean:
	rm -rf frontend/dist backend/**/__pycache__ agent/__pycache__ tests/__pycache__
