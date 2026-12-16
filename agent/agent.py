#!/usr/bin/env python3
"""
NOOLAN — local agentic CTF solver.

Model : Huihui-Qwen3-Coder-30B-A3B-Instruct-abliterated (uncensored)
Transport: any OpenAI-compatible endpoint (Ollama :11434/v1 or llama-server :8081/v1)

Guarantees:
  * no invented flags  -> submit_flag is evidence-checked against this run's tool output
  * no runaway loop    -> step budget, repeat detection, context compaction
  * no internet needed -> web_search / web_fetch are tools, not model features
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
WORK = Path(os.environ.get("CTF_WORK", ROOT / "work")).resolve()
LOGS = Path(os.environ.get("CTF_LOGS", ROOT / "logs")).resolve()
PROMPT = Path(os.environ.get("CTF_PROMPT", Path(__file__).with_name("system_prompt.md")))

BASE = os.environ.get("LLM_BASE", "http://127.0.0.1:11434/v1")
MODEL = os.environ.get("LLM_MODEL", "noolan-coder-abl")

WORK.mkdir(parents=True, exist_ok=True)
LOGS.mkdir(parents=True, exist_ok=True)

FLAG_RE = re.compile(r"[A-Za-z0-9_]{2,32}\{[^}\n]{1,120}\}")
MAX_OUT = 4000
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) noolan/1.0"}

DONE = {"flag": None}
EVIDENCE = {"text": ""}      # every byte of tool output this run


# ------------------------------------------------------------------ helpers
def trunc(s: str, n: int = MAX_OUT) -> str:
    s = s or ""
    return s if len(s) <= n else s[:n] + f"\n...[truncated, total {len(s)} chars]"


def run_cmd(cmd: str, timeout: int = 120):
    p = subprocess.Popen(cmd, shell=True, cwd=str(WORK),
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, start_new_session=True)
    try:
        out, _ = p.communicate(timeout=timeout)
        code = p.returncode
    except subprocess.TimeoutExpired:
        try:
            os.killpg(os.getpgid(p.pid), signal.SIGKILL)
        except Exception:
            p.kill()
        out, _ = p.communicate()
        code, out = 124, (out or "") + f"\n[timeout after {timeout}s]"
    return code, trunc(out)


# ------------------------------------------------------------------ tools
def t_bash(a):
    return run_cmd(a["command"], int(a.get("timeout", 120)))


def t_python(a):
    f = WORK / f"_scratch_{int(time.time() * 1000) % 100000}.py"
    f.write_text(a["code"])
    return run_cmd(f"python3 {f.name}", int(a.get("timeout", 120)))


def t_read_file(a):
    p = (WORK / a["path"]).resolve()
    if not p.exists():
        return 1, f"no such file: {a['path']}"
    b = p.read_bytes()[: int(a.get("max_bytes", 20000))]
    try:
        return 0, trunc(b.decode("utf-8", "replace"))
    except Exception:
        return 0, trunc(b.hex())


def t_write_file(a):
    p = (WORK / a["path"]).resolve()
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(a["content"])
    return 0, f"wrote {len(a['content'])} bytes -> {a['path']}"


def t_list_dir(a):
    p = (WORK / a.get("path", ".")).resolve()
    if not p.exists():
        return 1, f"no such dir: {a.get('path', '.')}"
    rows = []
    for c in sorted(p.iterdir()):
        try:
            rows.append(f"{'d' if c.is_dir() else '-'} {c.stat().st_size:>10} {c.name}")
        except OSError:
            rows.append(f"? {c.name}")
    return 0, trunc("\n".join(rows) or "(empty)")


def t_web_search(a):
    q, n = a["query"], int(a.get("max_results", 6))
    try:
        from ddgs import DDGS
    except Exception:
        try:
            from duckduckgo_search import DDGS
        except Exception:
            DDGS = None
    last = "no search backend"
    if DDGS is not None:
        try:
            with DDGS() as d:
                res = list(d.text(q, max_results=n))
            if res:
                return 0, trunc("\n\n".join(
                    f"[{i}] {r.get('title','')}\n{r.get('href', r.get('url',''))}\n"
                    f"{(r.get('body') or '')[:400]}" for i, r in enumerate(res, 1)))
        except Exception as e:
            last = f"ddgs failed: {e}"
    try:                                    # keyless HTML fallback
        import html
        r = requests.post("https://html.duckduckgo.com/html/",
                          data={"q": q}, headers=UA, timeout=20)
        links = re.findall(r'result__a"[^>]*href="(.*?)".*?>(.*?)</a>', r.text, re.S)
        out = [f"[{i}] {html.unescape(re.sub('<.*?>', '', t))}\n{html.unescape(u)}"
               for i, (u, t) in enumerate(links[:n], 1)]
        if out:
            return 0, trunc("\n\n".join(out))
    except Exception as e:
        return 1, f"{last}; html fallback failed: {e}"
    return 1, last


def t_web_fetch(a):
    r = requests.get(a["url"], headers=UA, timeout=30)
    r.raise_for_status()
    txt = r.text
    try:
        import trafilatura
        txt = trafilatura.extract(txt) or txt
    except Exception:
        txt = re.sub(r"(?is)<(script|style).*?</\1>", " ", txt)
        txt = re.sub(r"<[^>]+>", " ", txt)
    return 0, trunc(re.sub(r"[ \t]+", " ", txt), int(a.get("max_chars", 6000)))


def t_submit_flag(a):
    flag = a["flag"].strip()
    if not FLAG_RE.search(flag):
        return 1, f"'{flag}' does not look like a flag (expected <name>{{...}})"
    flag = FLAG_RE.search(flag).group(0)
    if EVIDENCE["text"] and flag not in EVIDENCE["text"]:
        return 1, (f"REJECTED: '{flag}' never appeared in any tool output this run. "
                   f"Do not guess; re-derive it from real output.")
    DONE["flag"] = flag
    (WORK / "flag.txt").write_text(flag + "\n")
    return 0, f"FLAG ACCEPTED (evidence-backed): {flag}"


EXEC = {"bash": t_bash, "python": t_python, "read_file": t_read_file,
        "write_file": t_write_file, "list_dir": t_list_dir,
        "web_search": t_web_search, "web_fetch": t_web_fetch,
        "submit_flag": t_submit_flag}

TOOLS = [
    {"type": "function", "function": {
        "name": "bash",
        "description": "Run a shell command in the sandbox. Use for recon and installed CTF tools (file, strings, binwalk, exiftool, tshark, r2, objdump, nmap, nc).",
        "parameters": {"type": "object", "properties": {
            "command": {"type": "string"}, "timeout": {"type": "integer", "default": 120}},
            "required": ["command"]}}},
    {"type": "function", "function": {
        "name": "python",
        "description": "Run a Python 3 script. Use for decoding, crypto math, bytes, pwntools, z3.",
        "parameters": {"type": "object", "properties": {
            "code": {"type": "string"}, "timeout": {"type": "integer", "default": 120}},
            "required": ["code"]}}},
    {"type": "function", "function": {
        "name": "read_file",
        "description": "Read a sandbox file as text (hex if binary).",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string"}, "max_bytes": {"type": "integer", "default": 20000}},
            "required": ["path"]}}},
    {"type": "function", "function": {
        "name": "write_file",
        "description": "Write a file into the sandbox (scripts, notes).",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string"}, "content": {"type": "string"}},
            "required": ["path", "content"]}}},
    {"type": "function", "function": {
        "name": "list_dir",
        "description": "List a sandbox directory.",
        "parameters": {"type": "object", "properties": {"path": {"type": "string"}}}}},
    {"type": "function", "function": {
        "name": "web_search",
        "description": "Search the web for a TECHNIQUE or an exact error string. Returns titles, urls, snippets.",
        "parameters": {"type": "object", "properties": {
            "query": {"type": "string"}, "max_results": {"type": "integer", "default": 6}},
            "required": ["query"]}}},
    {"type": "function", "function": {
        "name": "web_fetch",
        "description": "Fetch a URL and return readable text (writeups, docs).",
        "parameters": {"type": "object", "properties": {
            "url": {"type": "string"}, "max_chars": {"type": "integer", "default": 6000}},
            "required": ["url"]}}},
    {"type": "function", "function": {
        "name": "submit_flag",
        "description": "Submit the final flag. Must be copied verbatim from tool output.",
        "parameters": {"type": "object", "properties": {"flag": {"type": "string"}},
                       "required": ["flag"]}}},
]


# ------------------------------------------------------------------ llm
def chat(messages, temperature=0.2, max_tokens=1400):
    payload = {"model": MODEL, "messages": messages,
               "temperature": temperature, "max_tokens": max_tokens,
               "tools": TOOLS, "tool_choice": "auto"}
    if os.environ.get("LLM_NO_THINK") == "1":
        payload["chat_template_kwargs"] = {"enable_thinking": False}
    r = requests.post(f"{BASE}/chat/completions", json=payload, timeout=900)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]


def parse_text_tool_call(text: str):
    if not text:
        return None
    m = re.search(r'\{\s*"name"\s*:\s*"(\w+)"\s*,\s*"arguments"\s*:\s*(\{.*?\})\s*\}', text, re.S)
    if m:
        return {"id": "txt", "type": "function",
                "function": {"name": m.group(1), "arguments": m.group(2)}}

    # Last-resort compatibility for models that emit a command instead of a tool call.
    command = re.search(
        r"COMMAND:\s*```(?:bash|sh|shell)?\s*\n?(.*?)\n?```",
        text,
        re.I | re.S,
    )
    if command:
        return {"id": "txt", "type": "function",
                "function": {"name": "bash",
                             "arguments": json.dumps({"command": command.group(1).strip()})}}

    python_code = re.search(
        r"```(?:python|py)\s*\n?(.*?)\n?```",
        text,
        re.I | re.S,
    )
    if python_code:
        return {"id": "txt", "type": "function",
                "function": {"name": "python",
                             "arguments": json.dumps({"code": python_code.group(1).strip()})}}
    return None


def compact(messages, keep_recent=10, keep_chars=500):
    if len(messages) <= keep_recent + 3:
        return messages
    head = [messages[0]] if messages and messages[0].get("role") == "system" else []
    rest = messages[len(head):]
    out = []
    for i, m in enumerate(rest):
        if i < len(rest) - keep_recent and m.get("role") == "tool":
            c = m.get("content") or ""
            if len(c) > keep_chars:
                m = {**m, "content": c[:keep_chars] + "\n...[trimmed]"}
        out.append(m)
    return head + out


# ------------------------------------------------------------------ loops
def solve(task: str, category: str, max_steps: int, verbose: bool):
    logf = LOGS / f"run-{time.strftime('%Y%m%d-%H%M%S')}.jsonl"
    messages = [
        {"role": "system", "content": PROMPT.read_text()},
        {"role": "user", "content":
            f"CATEGORY: {category}\nSANDBOX: {WORK}\n"
            f"FLAG FORMAT: <name>{{...}}  (picoCTF{{...}} for picoCTF)\n\n"
            f"CHALLENGE:\n{task}\n\nStart with 1 — RECON."},
    ]
    seen, fails = {}, 0

    for step in range(1, max_steps + 1):
        messages = compact(messages)
        try:
            msg = chat(messages)
        except Exception as e:
            print(f"[{step}] LLM error: {e}", file=sys.stderr)
            time.sleep(2)
            continue

        content = (msg.get("content") or "").strip()
        calls = msg.get("tool_calls") or []
        if not calls:
            tc = parse_text_tool_call(content)
            if tc:
                calls = [tc]

        amsg = {"role": "assistant", "content": content or ""}
        if calls:
            amsg["tool_calls"] = calls
        messages.append(amsg)
        if verbose and content:
            print(f"\n--- step {step} ---\n{content}")

        if not calls:
            if DONE["flag"]:
                break
            messages.append({"role": "user", "content":
                "Act now: exactly one tool call. One line HYPOTHESIS, then the call."})
            continue

        for tc in calls:
            fn = tc["function"]["name"]
            raw = tc["function"].get("arguments") or "{}"
            try:
                args = json.loads(raw) if isinstance(raw, str) else raw
            except Exception:
                args = {}
            sig = hashlib.md5(f"{fn}:{json.dumps(args, sort_keys=True)}".encode()).hexdigest()
            seen[sig] = seen.get(sig, 0) + 1

            try:
                code, out = (EXEC[fn](args) if fn in EXEC else (1, f"unknown tool '{fn}'"))
            except Exception as e:
                code, out = 1, f"tool error: {e}"

            fails = fails + 1 if code != 0 else 0
            EVIDENCE["text"] = (EVIDENCE["text"] + out + "\n")[-200_000:]
            if seen[sig] >= 2 and not DONE["flag"]:
                out += "\n[SYSTEM] same call already ran; change approach."
            messages.append({"role": "tool", "tool_call_id": tc.get("id", f"c{step}"),
                             "content": f"exit={code}\n{out}"})
            with logf.open("a") as f:
                f.write(json.dumps({"step": step, "tool": fn, "args": args,
                                    "exit": code, "out": out[:2000]}) + "\n")
            print(f"[{step:02d}] {fn} -> exit {code} ({len(out)} chars)")
            if verbose:
                print(out[:1200])
            if fails >= 3:
                messages.append({"role": "user", "content":
                    "[SYSTEM] 3 failures. Pick a different technique family."})
                fails = 0

        if DONE["flag"]:
            print(f"\n=== SOLVED in {step} steps: {DONE['flag']} ===")
            return DONE["flag"]

    print(f"\n=== NOT SOLVED after {max_steps} steps (log: {logf}) ===")
    return None


def solve_offline():
    """Tool-pipeline test with no model at all."""
    print("[offline] exercising tools (no LLM)")
    acc = ""
    for name, args in [
        ("list_dir", {"path": "."}),
        ("bash", {"command": "file * 2>/dev/null; ls -la"}),
        ("python", {"code": "import base64,pathlib,glob\nfor f in sorted(glob.glob('*.b64')):\n    print(base64.b64decode(pathlib.Path(f).read_text()).decode('utf-8','replace'))"}),
    ]:
        code, out = EXEC[name](args)
        print(f"[offline] {name} -> exit {code}\n{out[:400]}")
        acc += out + "\n"
    EVIDENCE["text"] = acc
    m = FLAG_RE.search(acc)
    if not m:
        print("[offline] FAIL: no flag in tool output")
        return None
    code, out = EXEC["submit_flag"]({"flag": m.group(0)})
    print(f"[offline] submit_flag -> exit {code}: {out}")
    print("[offline] PASS" if code == 0 else "[offline] FAIL")
    return m.group(0) if code == 0 else None


def main():
    ap = argparse.ArgumentParser(description="NOOLAN local CTF agent")
    ap.add_argument("--task", help="challenge text")
    ap.add_argument("--task-file", help="read challenge text from a file")
    ap.add_argument("--category", default="auto",
                    choices=["auto", "web", "crypto", "rev", "pwn", "forensics", "misc", "blockchain"])
    ap.add_argument("--steps", type=int, default=int(os.environ.get("MAX_STEPS", 30)))
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--offline", action="store_true", help="test tools without an LLM")
    a = ap.parse_args()

    if a.offline:
        solve_offline()
        return

    task = a.task or (Path(a.task_file).read_text() if a.task_file else None) \
        or "Solve the challenge in the sandbox. Start with recon."
    print(f"model={MODEL}  base={BASE}  work={WORK}")
    solve(task, a.category, a.steps, a.verbose)


if __name__ == "__main__":
    main()
