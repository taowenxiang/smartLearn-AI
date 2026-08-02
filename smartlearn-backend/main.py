import os
import re

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from services.llm import answer_from_pages
from services.pdf import extract_pages


app = FastAPI(title="SmartLearn Lite API")

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

documents: dict[str, list[dict]] = {}


class ChatRequest(BaseModel):
    chat_id: str = "day2-demo"
    message: str = Field(min_length=2, max_length=2000)


@app.get("/")
def read_root() -> dict[str, str]:
    return {"message": "SmartLearn Lite API is running"}


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/upload")
async def upload(chat_id: str, file: UploadFile) -> dict:
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty")

    try:
        pages = extract_pages(pdf_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    characters = sum(len(page["text"]) for page in pages)
    if characters == 0:
        raise HTTPException(
            status_code=422,
            detail="The PDF contains no readable text; OCR is not supported",
        )

    documents[chat_id] = pages
    return {
        "status": "uploaded",
        "filename": file.filename,
        "pages": len(pages),
        "characters": characters,
    }


@app.post("/chat")
def chat(request: ChatRequest) -> dict:
    pages = documents.get(request.chat_id)
    if pages is None:
        raise HTTPException(
            status_code=404,
            detail="No document found for this chat ID; upload the PDF again first",
        )

    try:
        answer = answer_from_pages(pages, request.message)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="The AI service is temporarily unavailable",
        ) from exc

    valid_pages = {page["page"] for page in pages}
    citations = sorted(
        {
            page_number
            for match in re.finditer(r"\[Page\s+(\d+)\]", answer)
            if (page_number := int(match.group(1))) in valid_pages
        }
    )
    return {"answer": answer, "citations": citations}
