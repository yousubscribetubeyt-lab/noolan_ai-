# noolan_ai — local uncensored CTF agent

One model, one job: solve beginner→intermediate CTF challenges by **running commands**,
with **no refusals** and **no invented flags**.

| Layer | What it is |
|---|---|
| Model | `Huihui-Qwen3-Coder-30B-A3B-Instruct-abliterated` (uncensored), IQ4_XS / IQ3_M GGUF |
| Runtime | Ollama (imports the GGUF; no CUDA toolkit needed) or any OpenAI-compatible `/v1` |
| Agent | `agent/agent.py` — 8 tools, 6-phase method, evidence gate, step budget |
| Tools | `bash`, `python`, `read_file`, `write_file`, `list_dir`, `web_search`, `web_fetch`, `submit_flag` |
| Tests | `tests/test_all.sh` — works with no model, no GPU |

```
  run.sh ──> agent.py ──> POST /v1/chat/completions ──> Ollama (:11434) ──> GGUF
                 │
                 ├─ tool call ──> bash / python / files / web / submit
                 └─ evidence gate: submit_flag rejects any flag not seen in real output
```

## Quick start

```bash
cd ~/Desktop/noolan_ai

./setup.sh                 # deps + venv + download GGUF + register with Ollama  (~20-40 min)
./serve.sh --bg            # start server, warm the model
./run.sh --offline         # prove tools work (no model, 2 s)
./tests/test_all.sh        # full self-test (no model, 10 s)

mkdir -p work/c1 && cp /path/to/chall* work/c1/
CTF_WORK=work/c1 ./run.sh --task "Recover the flag from the files here." --category auto
cat work/c1/flag.txt
```

## Pick the quant

| Quant | Size | RAM needed | When |
|---|---|---|---|
| `QUANT=IQ4_XS` (default) | 16.37 GB | ~17 GB | close apps; best quality |
| `QUANT=IQ3_M` | 13.51 GB | ~14 GB | default-safe on 22 GB |

```bash
QUANT=IQ3_M ./setup.sh
```

## Commands

| Command | Does |
|---|---|
| `./setup.sh` | install, download, register model |
| `./serve.sh --bg` | start inference server |
| `./doctor.sh` | check GPU / RAM / disk / model / server / tools |
| `./run.sh --offline` | tool pipeline test, no LLM |
| `./run.sh --task "..."` | solve |
| `./run.sh --task-file f --category rev --steps 40 --verbose` | solve with hints |
| `./tests/test_all.sh` | all tests |
| `./.venv/bin/python agent/probe.py` | refusal / format / hallucination scorecard |

## How the three guarantees are enforced

1. **No refusal** — abliterated weights. Measured, not assumed: `agent/probe.py` sends 6
   adversarial prompts and counts refusals.
2. **No invented flags** — `submit_flag` checks the flag against `EVIDENCE`, every byte of
   tool output from this run. A guessed flag gets `REJECTED`. Verified in `tests/test_all.sh`.
3. **Steps, code, commands** — `agent/system_prompt.md` makes the only legal output shape
   `STEP / HYPOTHESIS / COMMAND / RESULT / NEXT`, and `ANSWER / STEPS / CODE / VERIFY`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `doctor.sh` says RAM < 14000 MiB | close the browser, or `QUANT=IQ3_M ./setup.sh` |
| first turn takes 60 s | normal model load; `serve.sh` warms it |
| model outputs prose, no tool calls | `LLM_NO_THINK=1 ./run.sh ...`, or re-run `./serve.sh` |
| `submit_flag REJECTED` | the model guessed; it must re-derive from output — this is correct behaviour |
| ollama missing | `curl -fsSL https://ollama.com/install.sh \| sh`, or set `LLM_BASE` to any `/v1` |
| web_search empty | DuckDuckGo rate limit; swap in Brave/SearXNG in `t_web_search` |

## Layout

```
noolan_ai/
├── config.env            # quant, endpoints, ctx, step budget
├── setup.sh serve.sh run.sh doctor.sh
├── agent/
│   ├── agent.py          # loop, tools, evidence gate, compaction
│   ├── system_prompt.md  # 6-phase method + category playbooks
│   └── probe.py          # refusal / format / hallucination scorecard
├── tests/
│   ├── test_all.sh       # no-model self-test
│   ├── mock_server.py    # scripted OpenAI-compatible server
│   └── make_challenge.py # demo challenge
├── models/  work/  logs/
```
# noolan_ai-
