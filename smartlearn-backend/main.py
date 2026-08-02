from __future__ import annotations

import asyncio
import os
import re
from pathlib import Path
from typing import Annotated, Optional, Union

from fastapi import Depends, FastAPI, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from services.llm import answer_from_pages, evidence_page_numbers
from services.pdf import extract_pages
from services.rate_limit import SlidingWindowRateLimiter
from services.store import DocumentStore


app = FastAPI(title="SmartLearn Lite API", version="1.1.0")

MAX_FILE_BYTES = int(os.getenv("MAX_FILE_BYTES", str(10 * 1024 * 1024)))
MAX_DOCUMENT_CHARACTERS = int(os.getenv("MAX_DOCUMENT_CHARACTERS", "250000"))
DOCUMENT_TTL_SECONDS = int(os.getenv("DOCUMENT_TTL_SECONDS", "1800"))
MAX_DOCUMENT_SESSIONS = int(os.getenv("MAX_DOCUMENT_SESSIONS", "24"))
MAX_TOTAL_CHARACTERS = int(os.getenv("MAX_TOTAL_CHARACTERS", "3000000"))
CHAT_TIMEOUT_SECONDS = int(os.getenv("CHAT_TIMEOUT_SECONDS", "60"))
UPLOAD_TIMEOUT_SECONDS = int(os.getenv("UPLOAD_TIMEOUT_SECONDS", "20"))
MAX_CONCURRENT_AI_REQUESTS = int(os.getenv("MAX_CONCURRENT_AI_REQUESTS", "4"))

CHAT_ID_PATTERN = r"^[A-Za-z0-9_-]{8,64}$"
chat_id_query = Query(min_length=8, max_length=64, pattern=CHAT_ID_PATTERN)
bearer_scheme = HTTPBearer(auto_error=False)
ai_slots = asyncio.Semaphore(MAX_CONCURRENT_AI_REQUESTS)
rate_limiter = SlidingWindowRateLimiter()
documents = DocumentStore(
    ttl_seconds=DOCUMENT_TTL_SECONDS,
    max_sessions=MAX_DOCUMENT_SESSIONS,
    max_total_characters=MAX_TOTAL_CHARACTERS,
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


class ChatRequest(BaseModel):
    chat_id: str = Field(
        default="day2-demo",
        min_length=8,
        max_length=64,
        pattern=CHAT_ID_PATTERN,
    )
    message: str = Field(min_length=2, max_length=2000)


def client_identifier(request: Request) -> str:
    forwarded = request.headers.get("cf-connecting-ip")
    if forwarded:
        return forwarded[:64]
    return request.client.host if request.client else "unknown"


def require_rate_limit(
    request: Request,
    *,
    scope: str,
    limit: int,
    window_seconds: int,
) -> None:
    key = f"{scope}:{client_identifier(request)}"
    if not rate_limiter.allow(key, limit=limit, window_seconds=window_seconds):
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Wait a moment and try again.",
        )


def require_openrouter_key(
    credentials: Annotated[
        Optional[HTTPAuthorizationCredentials],
        Depends(bearer_scheme),
    ],
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Connect your own OpenRouter account before asking a question.",
        )
    api_key = credentials.credentials.strip()
    if not 20 <= len(api_key) <= 256 or any(char.isspace() for char in api_key):
        raise HTTPException(status_code=401, detail="The OpenRouter key is invalid.")
    return api_key


@app.get("/")
def read_root() -> dict[str, str]:
    return {"message": "SmartLearn Lite API is running"}


@app.get("/health")
def health() -> dict[str, Union[bool, str]]:
    return {"ok": True, "service": "smartlearn-api", "version": "1.1.0"}


@app.post("/upload")
async def upload(
    request: Request,
    chat_id: Annotated[str, chat_id_query],
    file: UploadFile,
) -> dict:
    require_rate_limit(
        request,
        scope="upload",
        limit=8,
        window_seconds=10 * 60,
    )
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    pdf_bytes = await file.read(MAX_FILE_BYTES + 1)
    await file.close()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty")
    if len(pdf_bytes) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"PDF must be smaller than {MAX_FILE_BYTES // (1024 * 1024)} MB",
        )

    try:
        pages = await asyncio.wait_for(
            asyncio.to_thread(extract_pages, pdf_bytes),
            timeout=UPLOAD_TIMEOUT_SECONDS,
        )
    except TimeoutError as exc:
        raise HTTPException(
            status_code=408,
            detail="The PDF took too long to process.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    characters = sum(len(page["text"]) for page in pages)
    if characters == 0:
        raise HTTPException(
            status_code=422,
            detail="The PDF contains no readable text; OCR is not supported",
        )
    if characters > MAX_DOCUMENT_CHARACTERS:
        raise HTTPException(
            status_code=413,
            detail="The PDF contains too much text for this public demo.",
        )

    documents.put(chat_id, pages, characters)
    return {
        "status": "uploaded",
        "filename": Path(file.filename or "document.pdf").name[:120],
        "pages": len(pages),
        "characters": characters,
        "expires_in_seconds": DOCUMENT_TTL_SECONDS,
    }


@app.post("/chat")
async def chat(
    body: ChatRequest,
    request: Request,
    api_key: Annotated[str, Depends(require_openrouter_key)],
) -> dict:
    require_rate_limit(
        request,
        scope="chat",
        limit=24,
        window_seconds=5 * 60,
    )
    pages = documents.get(body.chat_id)
    if pages is None:
        raise HTTPException(
            status_code=404,
            detail="This temporary document expired or was cleared. Upload it again.",
        )

    try:
        async with ai_slots:
            answer = await asyncio.wait_for(
                asyncio.to_thread(
                    answer_from_pages,
                    pages,
                    body.message,
                    api_key,
                ),
                timeout=CHAT_TIMEOUT_SECONDS,
            )
    except TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail="The AI request timed out. Try again.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="OpenRouter rejected or could not complete the request. Check your key and try again.",
        ) from exc

    evidence_pages = set(evidence_page_numbers(pages, body.message))
    model_citations = {
        page_number
        for match in re.finditer(r"\[Page\s+(\d+)\]", answer)
        if (page_number := int(match.group(1))) in evidence_pages
    }
    insufficient_answer = any(
        marker in answer.lower()
        for marker in (
            "does not provide",
            "not provided in",
            "not in the provided",
            "insufficient information",
        )
    )
    citations = sorted(
        {
            *model_citations,
            *([] if insufficient_answer else evidence_pages),
        }
    )
    return {"answer": answer, "citations": citations}
