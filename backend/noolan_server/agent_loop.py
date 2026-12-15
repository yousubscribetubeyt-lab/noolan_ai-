"""Tool-using agent loop for the ``agent`` reasoning mode."""
from __future__ import annotations

import asyncio
import hashlib
import json
from typing import Any, AsyncIterator

from .config import settings
from .llm import complete
from .sandbox import (
    TOOL_SCHEMAS,
    ToolContext,
    execute_tool,
    parse_text_tool_call,
    trunc,
)


def _preview(name: str, args: dict[str, Any]) -> str:
    if name == "bash":
        return f"$ {args.get('command', '')}"
    if name == "python":
        code = (args.get("code") or "").strip()
        return f"$ python\n{code[:800]}" + ("\n..." if len(code) > 800 else "")
    if name == "read_file":
        return f"$ read_file {args.get('path')}"
    if name == "write_file":
        return f"$ write_file {args.get('path')} ({len(args.get('content') or '')} bytes)"
    if name == "list_dir":
        return f"$ list_dir {args.get('path', '.')}"
    if name == "web_search":
        return f"$ web_search {args.get('query')}"
    if name == "web_fetch":
        return f"$ web_fetch {args.get('url')}"
    if name == "submit_flag":
        return f"$ submit_flag {args.get('flag')}"
    return f"$ {name} {json.dumps(args, ensure_ascii=False)}"


def _block(step: int, name: str, args: dict[str, Any], code: int, out: str) -> str:
    body = f"{_preview(name, args)}\nexit {code}\n{trunc(out, 1200)}"
    return f"\n**Step {step}** · `{name}`\n\n```console\n{body}\n```\n"


async def agent_stream(messages: list[dict[str, Any]]) -> AsyncIterator[str]:
    """Run the tool loop, yielding readable Markdown trace chunks."""
    ctx = ToolContext()
    convo = list(messages)
    seen: dict[str, int] = {}
    failures = 0

    for step in range(1, settings.agent_max_steps + 1):
        msg = await complete(convo, temperature=0.2, max_tokens=1200, tools=TOOL_SCHEMAS)
        content = (msg.get("content") or "").strip()
        calls = msg.get("tool_calls") or []
        if not calls:
            text_call = parse_text_tool_call(content)
            if text_call:
                calls = [text_call]

        assistant_msg: dict[str, Any] = {"role": "assistant", "content": content or ""}
        if calls:
            assistant_msg["tool_calls"] = calls
        convo.append(assistant_msg)

        if content and not calls:
            yield content + "\n\n"
        if not calls:
            if ctx.flag:
                return
            convo.append({
                "role": "user",
                "content": "Act now: exactly one tool call. One line HYPOTHESIS, then the call.",
            })
            continue

        for call in calls:
            fn = call["function"]["name"]
            raw = call["function"].get("arguments") or "{}"
            try:
                args = json.loads(raw) if isinstance(raw, str) else raw
            except json.JSONDecodeError:
                args = {}
            if not isinstance(args, dict):
                args = {}

            signature = hashlib.md5(
                f"{fn}:{json.dumps(args, sort_keys=True)}".encode()
            ).hexdigest()
            seen[signature] = seen.get(signature, 0) + 1

            code, out = await asyncio.to_thread(execute_tool, fn, args, ctx)
            ctx.evidence = (ctx.evidence + out + "\n")[-200_000:]
            failures = failures + 1 if code != 0 else 0
            if seen[signature] >= 2 and not ctx.flag:
                out += "\n[SYSTEM] same call already ran; change approach."

            convo.append({
                "role": "tool",
                "tool_call_id": call.get("id", f"c{step}"),
                "content": f"exit={code}\n{out}",
            })
            yield _block(step, fn, args, code, out)

            if failures >= 3:
                convo.append({
                    "role": "user",
                    "content": "[SYSTEM] 3 failures. Pick a different technique family.",
                })
                failures = 0

        if ctx.flag:
            yield f"\n**Flag accepted:** `{ctx.flag}`\n"
            return

    yield (
        f"\n**Step budget exhausted** ({settings.agent_max_steps} steps). "
        "Partial notes are in the sandbox; ask me to continue."
    )
