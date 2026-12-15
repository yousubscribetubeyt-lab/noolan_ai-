"""POST /api/chat/stream - the bridge between the chat UI and the local model."""
from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from ..agent_loop import agent_stream
from ..config import settings
from ..llm import LLMError, stream_chat
from ..prompts import chat_system_prompt
from ..schemas import ChatMessagePayload, ChatRequest

router = APIRouter()

SSE_HEADERS = {
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


def _sse(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload)}\n\n"


def _fold_attachments(message: ChatMessagePayload) -> str:
    content = message.content or ""
    extras: list[str] = []
    for attachment in message.attachments or []:
        if attachment.textContent:
            extras.append(
                f"\n\n[Attached file: {attachment.name}]\n```\n"
                f"{attachment.textContent[:12000]}\n```"
            )
        elif attachment.dataBase64:
            extras.append(
                f"\n\n[Attached file: {attachment.name} ({attachment.mimeType}) - "
                "binary payload not inlined; the local model is text-only]"
            )
        else:
            extras.append(f"\n\n[Attached file: {attachment.name} ({attachment.mimeType})]")
    return content + "".join(extras)


def build_messages(request: ChatRequest) -> list[dict[str, Any]]:
    system = chat_system_prompt(
        request.reasoningMode,
        custom_instruction=request.systemInstruction,
        project_instructions=request.projectInstructions or "",
        memory_notes=request.memoryNotes,
        sandbox=str(settings.sandbox) if request.reasoningMode == "agent" else None,
    )
    history = [
        {"role": message.role, "content": _fold_attachments(message)}
        for message in request.messages
        if message.role != "system"
    ]

    # Keep the newest turns within the context budget.
    budget = settings.max_context_chars
    kept: list[dict[str, Any]] = []
    for message in reversed(history):
        content = message["content"]
        if kept and len(content) > budget:
            break
        if not kept and len(content) > budget:
            content = content[:budget] + "\n...[truncated]"
        kept.append({**message, "content": content})
        budget -= len(content)
        if budget <= 0:
            break

    return [{"role": "system", "content": system}, *reversed(kept)]


@router.post("/api/chat/stream")
async def chat_stream(request: ChatRequest) -> StreamingResponse:
    async def events():
        try:
            messages = build_messages(request)
            if request.reasoningMode == "agent":
                async for chunk in agent_stream(messages):
                    yield _sse({"text": chunk})
            else:
                async for chunk in stream_chat(messages):
                    yield _sse({"text": chunk})
            yield _sse({"done": True})
        except LLMError as exc:
            yield _sse({"error": str(exc)})
        except Exception as exc:  # noqa: BLE001 - always keep the stream well-formed
            yield _sse({"error": f"Unexpected backend error: {exc}"})

    return StreamingResponse(events(), media_type="text/event-stream", headers=SSE_HEADERS)
