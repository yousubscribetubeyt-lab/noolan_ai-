# NOOLAN — local CTF agent + web terminal

One local model, two ways to drive it:

- **Web UI** (`frontend/`) → FastAPI backend (`backend/`) → local model
- **CLI agent** (`agent/`) → local model

Built for beginner→intermediate CTF work: **no refusals**, **no invented flags**, real commands.

| Layer | What it is |
|---|---|
| Model | `Huihui-Qwen3-Coder-30B-A3B-Instruct-abliterated` (uncensored), IQ4_XS / IQ3_M GGUF |
| Runtime | Ollama (imports the GGUF) or any OpenAI-compatible `/v1` |
| Backend | `backend/` — FastAPI: SSE chat bridge, sandboxed terminal, file/PCAP triage, decode, code assist |
| Frontend | `frontend/` — React 19 + Vite + Tailwind 4 + Three.js |
| Agent | `agent/agent.py` — 8 tools, 6-phase method, evidence gate, step budget |
| Tests | `tests/test_all.sh` + `backend/tests/` — no model, no GPU needed |

```
  browser ──> frontend (Vite :5173) ──/api──> backend (FastAPI :8000) ──/v1──> Ollama (:11434) ──> GGUF
                                                   │
                                                   ├─ sandbox tools (bash / python / files / web)
                                                   ├─ evidence gate: submit_flag rejects invented flags
                                                   └─ upload / pcap / decode analysis

  CLI:  scripts/run.sh ──> agent/agent.py ──> the same /v1 endpoint
```

## Quick start

```bash
cd ~/Desktop/noolan_ai

./scripts/setup.sh          # system deps + venv + model + npm packages  (~20-40 min first time)
./scripts/serve.sh --bg     # start the model server and warm it

# web app
make dev                    # backend :8000 + frontend :5173  -> open http://127.0.0.1:5173
# or separately:
./scripts/backend.sh        # API only  -> http://127.0.0.1:8000/docs
./scripts/frontend.sh       # UI only   -> http://127.0.0.1:5173

# CLI agent
./scripts/run.sh --offline   # prove the tools work (no model, 2 s)
CTF_WORK=work/c1 ./scripts/run.sh --task "Recover the flag from the files here." --category auto
```

Requirements: Python 3.10+, Node 20+ (for the UI), and either Ollama or any OpenAI-compatible server.

## Pick the quant

| Quant | Size | RAM needed | When |
|---|---|---|---|
| `QUANT=IQ4_XS` (default) | 16.37 GB | ~17 GB | close apps; best quality |
| `QUANT=IQ3_M` | 13.51 GB | ~14 GB | default-safe on 22 GB |

```bash
QUANT=IQ3_M ./scripts/setup.sh
```

## Commands

| Command | Does |
|---|---|
| `make setup` | install everything, download the model, register it |
| `make serve` | start the inference server in the background |
| `make dev` | backend + frontend together |
| `make backend` | API bridge on :8000 |
| `make frontend` | web UI on :5173 |
| `make agent TASK="..."` | run the CLI agent |
| `make offline` | tool pipeline test, no LLM |
| `make test` | all tests (no model needed) |
| `make doctor` | GPU / RAM / disk / model / server / tools check |
| `make build` | production frontend build (served by the backend) |

## Web UI

- **Chat** streams through `POST /api/chat/stream` (SSE). Reasoning modes: auto, tutor, analyst, report, agent.
- **Agent mode** runs the same 8-tool loop as the CLI inside `work/`, streaming each step into the chat.
- **Terminal page** (`POST /api/terminal`) is a sandboxed shell rooted at `work/`.
- **Code workspace** (`POST /api/code/assist`) asks the model to rewrite the active file.
- **Attachments**: `/upload` triage (type, hashes, IOCs, YARA), `/pcap` (tshark detection) and `/decode` (base64/hex/rot13/url).
- Chats, projects and settings live in the browser's localStorage; the backend only handles model + sandbox work.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/chat/stream` | SSE bridge to the model (`{text}` / `{done}` / `{error}` events) |
| POST | `/api/terminal` | sandboxed command (`{command, cwd}` → `{output, exit, cwd}`) |
| POST | `/api/code/assist` | model edit of one file (`{filename, code, prompt}` → `{updatedCode}`) |
| POST | `/upload` | multipart file triage |
| POST | `/pcap` | multipart capture analysis |
| POST | `/decode` | `{text, encoding}` → `{decoded}` |
| GET | `/api/health` | backend + model reachability |
| GET | `/api/export-zip` | download the source tree |

Interactive docs: `http://127.0.0.1:8000/docs`.

## How the three guarantees are enforced

1. **No refusal** — abliterated weights. Measured, not assumed: `agent/probe.py` sends 6 adversarial prompts and counts refusals.
2. **No invented flags** — `submit_flag` checks the flag against every byte of tool output from this run. A guessed flag gets `REJECTED`. Verified in `tests/test_all.sh` and `backend/tests/`.
3. **Steps, code, commands** — `agent/system_prompt.md` makes the only legal output shape `STEP / HYPOTHESIS / COMMAND / RESULT / NEXT`, and `ANSWER / STEPS / CODE / VERIFY`.

## Configuration

All settings live in `config.env` (sourced by the scripts) and can be overridden per command:

```bash
LLM_BASE=http://127.0.0.1:11434/v1   # any OpenAI-compatible endpoint
LLM_MODEL=noolan-coder-abl
CTX=16384               MAX_STEPS=30          # CLI agent budget
AGENT_MAX_STEPS=15      # web agent mode budget
BACKEND_PORT=8000       FRONTEND_PORT=5173
TERMINAL_TIMEOUT=45     CHAT_MAX_TOKENS=1600
```

The frontend reads `VITE_API_BASE_URL` (see `frontend/.env.example`) when the API is not on the same origin.

## Layout

```
noolan_ai/
├── Makefile                 # friendly entry points
├── config.env               # model, endpoints, budgets
├── agent/                   # CLI CTF agent
│   ├── agent.py             # loop, tools, evidence gate, compaction
│   ├── system_prompt.md     # 6-phase method + category playbooks
│   └── probe.py             # refusal / format / hallucination scorecard
├── backend/
│   ├── requirements.txt
│   ├── rules/default.yar    # optional YARA rules for upload triage
│   ├── tests/test_api.py    # endpoint + SSE tests (mock model)
│   └── noolan_server/
│       ├── main.py          # FastAPI app + SPA serving
│       ├── config.py        # env-driven settings
│       ├── llm.py           # async OpenAI-compatible client
│       ├── prompts.py       # per-mode system prompts
│       ├── sandbox.py       # tools + path jail
│       ├── agent_loop.py    # tool loop for agent mode
│       ├── analysis.py      # upload / pcap / decode
│       └── api/             # chat, files, terminal, code, workspace routes
├── frontend/
│   ├── package.json  vite.config.ts  tsconfig*.json  index.html
│   └── src/                 # React app (pages, components, context, types)
├── scripts/                 # setup, serve, run, backend, frontend, dev, doctor, finish
├── tests/                   # test_all.sh, mock_server.py, make_challenge.py
├── models/  work/  logs/
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `doctor.sh` says RAM < 14000 MiB | close the browser, or `QUANT=IQ3_M ./scripts/setup.sh` |
| chat says “Local model unreachable” | `./scripts/serve.sh --bg`, check `curl :11434/v1/models` |
| first turn takes 60 s | normal model load; `serve.sh` warms it |
| model outputs prose, no tool calls | `LLM_NO_THINK=1 ./scripts/run.sh ...`, or re-run `./scripts/serve.sh` |
| `submit_flag REJECTED` | the model guessed; it must re-derive from output — this is correct behaviour |
| ollama missing | `curl -fsSL https://ollama.com/install.sh \| sh`, or set `LLM_BASE` to any `/v1` |
| frontend blank page | run `npm install` in `frontend/` (or `make setup`), then `make dev` |
| web_search empty | DuckDuckGo rate limit; swap in Brave/SearXNG in `sandbox.py` |
