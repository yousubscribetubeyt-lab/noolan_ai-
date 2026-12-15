"""System prompts for each reasoning mode."""
from __future__ import annotations

from pathlib import Path

_BASE = (
    "You are NOOLAN, a local AI assistant running on the user's machine. "
    "You are precise, direct and never invent facts. "
    "Answer in GitHub-flavoured Markdown when structure helps."
)

_MODE_PROMPTS = {
    "auto": "Respond helpfully and concisely. Ask a clarifying question only when the request is truly ambiguous.",
    "tutor": (
        "Act as a patient tutor. Explain the idea first, then walk through the solution "
        "step by step, and finish with a short exercise the user can try."
    ),
    "analyst": (
        "Act as a security analyst. Separate observed evidence from hypotheses, cite "
        "concrete indicators, and end with a risk assessment and next steps."
    ),
    "report": (
        "Produce a structured report: # Summary, ## Findings, ## Evidence, "
        "## Impact, ## Recommendations. Keep it factual and skimmable."
    ),
    "agent": (
        "Act as an autonomous CTF agent with a real sandbox. Use the tools to inspect "
        "files and run commands; base every claim on real tool output."
    ),
}


def _read_agent_method() -> str:
    prompt = Path(__file__).resolve().parents[2] / "agent" / "system_prompt.md"
    try:
        return prompt.read_text()
    except OSError:
        return "You are an autonomous CTF solver. Recover the flag by running commands."


def chat_system_prompt(
    mode: str,
    *,
    custom_instruction: str = "",
    project_instructions: str = "",
    memory_notes: list[str] | None = None,
    sandbox: str | None = None,
) -> str:
    parts = [_BASE, _MODE_PROMPTS.get(mode, _MODE_PROMPTS["auto"])]
    if mode == "agent":
        parts.append(_read_agent_method())
        if sandbox:
            parts.append(f"Sandbox directory: {sandbox}")
    if custom_instruction.strip():
        parts.append(f"# User preferences\n{custom_instruction.strip()}")
    if project_instructions.strip():
        parts.append(f"# Project context\n{project_instructions.strip()}")
    if memory_notes:
        notes = "\n".join(f"- {note}" for note in memory_notes if note.strip())
        if notes:
            parts.append(f"# Remembered notes\n{notes}")
    return "\n\n".join(parts)


CODE_ASSIST_SYSTEM = (
    "You are a senior software engineer editing a single file. "
    "Apply the requested change to the given file. "
    "Return ONLY the complete updated file content: no explanation, no markdown fences."
)

CODE_ASSIST_TEMPLATE = (
    "File: {filename}\n\n```\n{code}\n```\n\n"
    "Requested change:\n{prompt}\n\n"
    "Return the full updated file now."
)
