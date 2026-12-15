"""Request/response models for the HTTP API."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

ReasoningMode = Literal["auto", "tutor", "analyst", "report", "agent"]


class AttachmentPayload(BaseModel):
    name: str
    mimeType: str = ""
    textContent: str | None = None
    dataBase64: str | None = None


class ChatMessagePayload(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str = ""
    attachments: list[AttachmentPayload] | None = None


class ChatRequest(BaseModel):
    messages: list[ChatMessagePayload] = Field(min_length=1)
    reasoningMode: ReasoningMode = "auto"
    systemInstruction: str = ""
    projectInstructions: str | None = None
    memoryNotes: list[str] | None = None


class TerminalRequest(BaseModel):
    command: str = Field(min_length=1, max_length=4000)
    cwd: str = "."


class TerminalResponse(BaseModel):
    output: str = ""
    exit: int = 0
    cwd: str = "."
    error: str | None = None


class CodeAssistRequest(BaseModel):
    filename: str
    code: str
    prompt: str


class CodeAssistResponse(BaseModel):
    updatedCode: str


class DecodeRequest(BaseModel):
    text: str
    encoding: Literal["base64", "hex", "rot13", "url"]


class DecodeResponse(BaseModel):
    decoded: str


class HealthResponse(BaseModel):
    status: str
    model: str
    llm_base: str
    model_reachable: bool
    loaded_models: list[str]
    sandbox: str
    version: str


class FileAnalysis(BaseModel):
    file_type: str
    mime_type: str
    size_bytes: int
    sha256: str


class UploadResponse(BaseModel):
    analysis: FileAnalysis
    iocs: dict[str, list[str]]
    yara: dict[str, list[str]]
    security_verdict: str


class PcapAlert(BaseModel):
    type: str
    severity: str
    mitre_id: str | None = None
    description: str


class PcapAnalysis(BaseModel):
    total_packets: int
    duration_seconds: float | None = None
    protocols: dict[str, int] = Field(default_factory=dict)
    dns_queries: list[str] = Field(default_factory=list)
    http_hosts: list[str] = Field(default_factory=list)
    tls_hosts: list[str] = Field(default_factory=list)


class PcapDetection(BaseModel):
    packets_analyzed: int
    total_alerts: int
    alerts: list[PcapAlert]


class PcapResponse(BaseModel):
    analysis: PcapAnalysis
    detection: PcapDetection


def as_dict(model: BaseModel) -> dict[str, Any]:
    return model.model_dump()
