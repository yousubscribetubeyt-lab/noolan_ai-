"""Minimal async client for any OpenAI-compatible ``/v1`` endpoint.

Works with Ollama (``http://127.0.0.1:11434/v1``), llama.cpp server,
vLLM, LM Studio or the mock server used by the test suite.
"""
from __future__ import annotations

import json
from typing import Any, AsyncIterator

import httpx

from .config import settings

# Model load on first request can be slow; generation even slower.
_TIMEOUT = httpx.Timeout(connect=8.0, read=900.0, write=60.0, pool=8.0)


class LLMError(RuntimeError):
    """Raised when the model endpoint is unreachable or returns an error."""


def _payload(
    messages: list[dict[str, Any]],
    *,
    stream: bool,
    temperature: float,
    max_tokens: int,
    tools: list[dict[str, Any]] | None,
    tool_choice: str | None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "model": settings.llm_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": stream,
    }
    if tools:
        payload["tools"] = tools
        payload["tool_choice"] = tool_choice or "auto"
    if settings.llm_no_think:
        # Qwen-style chat template switch; ignored by servers that don't know it.
        payload["chat_template_kwargs"] = {"enable_thinking": False}
    return payload


def _friendly_error(exc: Exception) -> LLMError:
    return LLMError(
        f"Local model unreachable at {settings.llm_base} ({exc.__class__.__name__}). "
        "Start it with ./scripts/serve.sh --bg and try again."
    )


async def stream_chat(
    messages: list[dict[str, Any]],
    *,
    temperature: float = 0.6,
    max_tokens: int | None = None,
) -> AsyncIterator[str]:
    """Yield content deltas from a streaming chat completion."""
    payload = _payload(
        messages,
        stream=True,
        temperature=temperature,
        max_tokens=max_tokens or settings.chat_max_tokens,
        tools=None,
        tool_choice=None,
    )
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            async with client.stream(
                "POST", f"{settings.llm_base}/chat/completions", json=payload
            ) as response:
                if response.status_code >= 400:
                    body = (await response.aread()).decode("utf-8", "replace")
                    raise LLMError(
                        f"Model endpoint returned HTTP {response.status_code}: {body[:500]}"
                    )
                async for line in response.aiter_lines():
                    line = line.strip()
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        obj = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    choices = obj.get("choices") or []
                    if not choices:
                        continue
                    delta = choices[0].get("delta") or {}
                    content = delta.get("content")
                    if content:
                        yield content
    except LLMError:
        raise
    except Exception as exc:  # noqa: BLE001 - surfaced to the UI as a readable error
        raise _friendly_error(exc) from exc


async def complete(
    messages: list[dict[str, Any]],
    *,
    temperature: float = 0.2,
    max_tokens: int = 1600,
    tools: list[dict[str, Any]] | None = None,
    tool_choice: str | None = None,
) -> dict[str, Any]:
    """Return the assistant message object of a non-streaming completion."""
    payload = _payload(
        messages,
        stream=False,
        temperature=temperature,
        max_tokens=max_tokens,
        tools=tools,
        tool_choice=tool_choice,
    )
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            response = await client.post(
                f"{settings.llm_base}/chat/completions", json=payload
            )
            if response.status_code >= 400:
                raise LLMError(
                    f"Model endpoint returned HTTP {response.status_code}: "
                    f"{response.text[:500]}"
                )
            data = response.json()
    except LLMError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise _friendly_error(exc) from exc
    try:
        return data["choices"][0]["message"]
    except (KeyError, IndexError, TypeError) as exc:
        raise LLMError(f"Unexpected model response: {json.dumps(data)[:400]}") from exc


async def endpoint_status() -> tuple[bool, list[str]]:
    """Return (reachable, model ids) for the configured endpoint."""
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(3.0)) as client:
            response = await client.get(f"{settings.llm_base}/models")
            response.raise_for_status()
            data = response.json()
        return True, [item.get("id", "") for item in data.get("data", []) if item.get("id")]
    except Exception:  # noqa: BLE001 - health check must never raise
        return False, []
