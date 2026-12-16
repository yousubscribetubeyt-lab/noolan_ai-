"""Sandboxed filesystem/command tools shared by the terminal and agent modes.

Everything is confined to ``settings.sandbox`` (``work/`` by default).
"""
from __future__ import annotations

import html
import json
import os
import re
import signal
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path

import requests

from .config import settings

MAX_OUT = 4000
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) noolan/1.0"}
FLAG_RE = re.compile(r"[A-Za-z0-9_]{2,32}\{[^}\n]{1,120}\}")


class SandboxError(ValueError):
    """Raised when a path would escape the sandbox."""


def sandbox_root() -> Path:
    root = settings.sandbox
    root.mkdir(parents=True, exist_ok=True)
    return root


def resolve_path(path: str, base: Path | None = None) -> Path:
    """Resolve *path* inside the sandbox; reject any escape attempt."""
    root = sandbox_root()
    base = base or root
    candidate = Path(path)
    target = (base / candidate if not candidate.is_absolute() else candidate).resolve()
    if target != root and root not in target.parents:
        raise SandboxError(f"'{path}' is outside the sandbox")
    return target


def relative(path: Path) -> str:
    root = sandbox_root()
    try:
        rel = path.resolve().relative_to(root)
    except ValueError:
        return "."
    return str(rel) if str(rel) != "." else "."


def trunc(text: str, limit: int = MAX_OUT) -> str:
    text = text or ""
    return text if len(text) <= limit else text[:limit] + f"\n...[truncated, total {len(text)} chars]"


def run_shell(command: str, cwd: Path, timeout: int) -> tuple[int, str]:
    """Run a shell command in *cwd* with a hard timeout. Returns (exit, output)."""
    proc = subprocess.Popen(
        command,
        shell=True,
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        start_new_session=True,
    )
    try:
        out, _ = proc.communicate(timeout=timeout)
        code = proc.returncode
    except subprocess.TimeoutExpired:
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        except Exception:  # noqa: BLE001
            proc.kill()
        out, _ = proc.communicate()
        code = 124
        out = (out or "") + f"\n[timeout after {timeout}s]"
    return code, trunc(out)


# --------------------------------------------------------------------- tools
@dataclass
class ToolContext:
    evidence: str = ""
    flag: str | None = None
    failures: int = 0
    notes: list[str] = field(default_factory=list)


def tool_bash(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    cwd = resolve_path(args.get("cwd", "."))
    if not cwd.is_dir():
        return 1, f"no such directory: {args.get('cwd')}"
    return run_shell(args["command"], cwd, int(args.get("timeout", 120)))


def tool_python(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    root = sandbox_root()
    script = root / f"_scratch_{int(time.time() * 1000) % 100000}.py"
    script.write_text(args["code"])
    return run_shell(f"python3 {script.name}", root, int(args.get("timeout", 120)))


def tool_read_file(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    path = resolve_path(args["path"])
    if not path.exists():
        return 1, f"no such file: {args['path']}"
    raw = path.read_bytes()[: int(args.get("max_bytes", 20000))]
    try:
        return 0, trunc(raw.decode("utf-8", "replace"))
    except Exception:  # noqa: BLE001
        return 0, trunc(raw.hex())


def tool_write_file(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    path = resolve_path(args["path"])
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(args["content"])
    return 0, f"wrote {len(args['content'])} bytes -> {args['path']}"


def tool_list_dir(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    path = resolve_path(args.get("path", "."))
    if not path.exists():
        return 1, f"no such dir: {args.get('path', '.')}"
    rows = []
    for child in sorted(path.iterdir()):
        try:
            rows.append(f"{'d' if child.is_dir() else '-'} {child.stat().st_size:>10} {child.name}")
        except OSError:
            rows.append(f"? {child.name}")
    return 0, trunc("\n".join(rows) or "(empty)")


def tool_web_search(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    query, limit = args["query"], int(args.get("max_results", 6))
    try:
        from ddgs import DDGS
    except Exception:  # noqa: BLE001
        try:
            from duckduckgo_search import DDGS  # type: ignore[no-redef]
        except Exception:  # noqa: BLE001
            DDGS = None  # type: ignore[assignment]
    last = "no search backend"
    if DDGS is not None:
        try:
            with DDGS() as ddgs:
                results = list(ddgs.text(query, max_results=limit))
            if results:
                return 0, trunc("\n\n".join(
                    f"[{i}] {r.get('title', '')}\n{r.get('href', r.get('url', ''))}\n"
                    f"{(r.get('body') or '')[:400]}"
                    for i, r in enumerate(results, 1)
                ))
        except Exception as exc:  # noqa: BLE001
            last = f"ddgs failed: {exc}"
    try:  # keyless HTML fallback
        resp = requests.post(
            "https://html.duckduckgo.com/html/", data={"q": query}, headers=UA, timeout=20
        )
        links = re.findall(r'result__a"[^>]*href="(.*?)".*?>(.*?)</a>', resp.text, re.S)
        out = [
            f"[{i}] {html.unescape(re.sub('<.*?>', '', title))}\n{html.unescape(url)}"
            for i, (url, title) in enumerate(links[:limit], 1)
        ]
        if out:
            return 0, trunc("\n\n".join(out))
    except Exception as exc:  # noqa: BLE001
        return 1, f"{last}; html fallback failed: {exc}"
    return 1, last


def tool_web_fetch(args: dict, _ctx: ToolContext) -> tuple[int, str]:
    resp = requests.get(args["url"], headers=UA, timeout=30)
    resp.raise_for_status()
    text = resp.text
    try:
        import trafilatura

        text = trafilatura.extract(text) or text
    except Exception:  # noqa: BLE001
        text = re.sub(r"(?is)<(script|style).*?</\1>", " ", text)
        text = re.sub(r"<[^>]+>", " ", text)
    return 0, trunc(re.sub(r"[ \t]+", " ", text), int(args.get("max_chars", 6000)))


def tool_submit_flag(args: dict, ctx: ToolContext) -> tuple[int, str]:
    raw = args["flag"].strip()
    match = FLAG_RE.search(raw)
    if not match:
        return 1, f"'{raw}' does not look like a flag (expected <name>{{...}})"
    flag = match.group(0)
    if ctx.evidence and flag not in ctx.evidence:
        return 1, (
            f"REJECTED: '{flag}' never appeared in any tool output this run. "
            "Do not guess; re-derive it from real output."
        )
    ctx.flag = flag
    (sandbox_root() / "flag.txt").write_text(flag + "\n")
    return 0, f"FLAG ACCEPTED (evidence-backed): {flag}"


TOOL_EXEC = {
    "bash": tool_bash,
    "python": tool_python,
    "read_file": tool_read_file,
    "write_file": tool_write_file,
    "list_dir": tool_list_dir,
    "web_search": tool_web_search,
    "web_fetch": tool_web_fetch,
    "submit_flag": tool_submit_flag,
}

TOOL_SCHEMAS = [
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


def execute_tool(name: str, args: dict, ctx: ToolContext) -> tuple[int, str]:
    if name not in TOOL_EXEC:
        return 1, f"unknown tool '{name}'"
    try:
        return TOOL_EXEC[name](args, ctx)
    except SandboxError as exc:
        return 1, str(exc)
    except requests.RequestException as exc:
        return 1, f"network error: {exc}"
    except Exception as exc:  # noqa: BLE001
        return 1, f"tool error: {exc}"


def parse_text_tool_call(text: str) -> dict | None:
    """Recover a tool call the model printed as JSON instead of a real call."""
    if not text:
        return None
    match = re.search(
        r'\{\s*"name"\s*:\s*"(\w+)"\s*,\s*"arguments"\s*:\s*(\{.*?\})\s*\}', text, re.S
    )
    if not match:
        command = re.search(
            r"COMMAND:\s*```(?:bash|sh|shell)?\s*\n?(.*?)\n?```",
            text,
            re.I | re.S,
        )
        if command:
            return {
                "id": "txt",
                "type": "function",
                "function": {
                    "name": "bash",
                    "arguments": json.dumps({"command": command.group(1).strip()}),
                },
            }

        python_code = re.search(
            r"```(?:python|py)\s*\n?(.*?)\n?```",
            text,
            re.I | re.S,
        )
        if python_code:
            return {
                "id": "txt",
                "type": "function",
                "function": {
                    "name": "python",
                    "arguments": json.dumps({"code": python_code.group(1).strip()}),
                },
            }
        return None
    return {
        "id": "txt",
        "type": "function",
        "function": {"name": match.group(1), "arguments": match.group(2)},
    }


def flag_from_output(text: str) -> str | None:
    match = FLAG_RE.search(text or "")
    return match.group(0) if match else None


__all__ = [
    "ToolContext",
    "TOOL_SCHEMAS",
    "execute_tool",
    "parse_text_tool_call",
    "resolve_path",
    "relative",
    "run_shell",
    "sandbox_root",
    "flag_from_output",
]
