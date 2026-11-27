"""Requirements source index management and on-demand download."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..schemas import SourceDownloadIn, SourceIn, SourceListOut, SourceOut
from ..services import add_source, download_source, load_sources

router = APIRouter(prefix="/api/sources", tags=["sources"])


@router.get("", response_model=SourceListOut, summary="List indexed requirements sources")
def list_sources() -> dict:
    return load_sources()


@router.post("", response_model=SourceOut, summary="Add a GitHub URL or owner/repo")
def create_source(payload: SourceIn) -> dict:
    try:
        return add_source(payload.model_dump())
    except Exception as exc:  # noqa: BLE001 - surface the script error to the UI
        raise HTTPException(status_code=400, detail=str(exc)[:2000]) from exc


@router.post("/download", summary="Download one indexed source and register it")
def download(payload: SourceDownloadIn) -> dict:
    try:
        return download_source(payload.model_dump())
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=str(exc)[:2000]) from exc
