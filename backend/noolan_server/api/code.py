"""POST /api/code/assist - let the model rewrite a file in the code workspace."""
from __future__ import annotations

import re

from fastapi import APIRouter, HTTPException

from ..llm import LLMError, complete
from ..prompts import CODE_ASSIST_SYSTEM, CODE_ASSIST_TEMPLATE
from ..schemas import CodeAssistRequest, CodeAssistResponse

router = APIRouter()

_FENCE_RE = re.compile(r"^\s*```[\w-]*\n(.*?)\n```\s*$", re.S)


def _strip_fences(text: str) -> str:
    match = _FENCE_RE.match(text)
    return match.group(1) if match else text


@router.post("/api/code/assist")
async def code_assist(request: CodeAssistRequest) -> CodeAssistResponse:
    messages = [
        {"role": "system", "content": CODE_ASSIST_SYSTEM},
        {
            "role": "user",
            "content": CODE_ASSIST_TEMPLATE.format(
                filename=request.filename, code=request.code, prompt=request.prompt
            ),
        },
    ]
    try:
        message = await complete(messages, temperature=0.1, max_tokens=4000)
    except LLMError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    updated = _strip_fences((message.get("content") or "").strip())
    if not updated:
        raise HTTPException(status_code=502, detail="The model returned an empty edit.")
    return CodeAssistResponse(updatedCode=updated)
