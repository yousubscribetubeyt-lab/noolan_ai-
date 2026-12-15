"""File endpoints: /upload, /pcap, /decode."""
from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile

from ..analysis import analyze_pcap, analyze_upload, decode_text
from ..schemas import DecodeRequest, DecodeResponse

router = APIRouter()


@router.post("/upload")
async def upload(file: UploadFile = File(...)) -> dict:
    data = await file.read()
    try:
        return analyze_upload(file.filename or "upload.bin", data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/pcap")
async def pcap(file: UploadFile = File(...)) -> dict:
    data = await file.read()
    try:
        return analyze_pcap(file.filename or "capture.pcap", data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/decode")
async def decode(request: DecodeRequest) -> DecodeResponse:
    try:
        return DecodeResponse(decoded=decode_text(request.text, request.encoding))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
