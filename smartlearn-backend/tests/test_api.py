from fastapi.testclient import TestClient

import main


client = TestClient(main.app)
CHAT_ID = "test-session-1234"


def upload_document(monkeypatch):
    pages = [
        {"page": 1, "text": "Attention heads have dimension 64."},
        {"page": 2, "text": "Training uses Adam."},
    ]
    monkeypatch.setattr(
        main,
        "extract_pages",
        lambda _content: pages,
    )
    monkeypatch.setattr(
        main.rag,
        "prepare_rag_chat_record",
        lambda **kwargs: {
            "chat_id": kwargs["chat_id"],
            "document_id": "test-document",
            "filename": kwargs["filename"],
            "pages": pages,
            "characters": 53,
            "file_path": None,
            "history": [],
            "_cleanup_directories": [],
        },
    )
    return client.post(
        f"/upload?chat_id={CHAT_ID}",
        files={"file": ("lesson.pdf", b"%PDF-test", "application/pdf")},
    )


def test_health_is_public_and_disables_caching():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["ok"] is True
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"


def test_upload_records_bounded_temporary_document(monkeypatch):
    response = upload_document(monkeypatch)

    assert response.status_code == 200
    assert response.json() == {
        "status": "uploaded",
        "filename": "lesson.pdf",
        "pages": 2,
        "characters": 53,
        "expires_in_seconds": main.DOCUMENT_TTL_SECONDS,
    }


def test_chat_requires_a_visitor_openrouter_key(monkeypatch):
    assert upload_document(monkeypatch).status_code == 200

    response = client.post(
        "/chat",
        json={"chat_id": CHAT_ID, "message": "What is the head dimension?"},
    )

    assert response.status_code == 401
    assert "OpenRouter" in response.json()["detail"]


def test_chat_uses_temporary_key_without_returning_it(monkeypatch):
    assert upload_document(monkeypatch).status_code == 200
    observed = {}

    def fake_answer(*, document, question, api_key, answer_model):
        observed.update(
            document=document,
            question=question,
            api_key=api_key,
            answer_model=answer_model,
        )
        return {
            "answer": "Each head uses 64 dimensions [Page 1].",
            "citations": [1],
            "sources": [{"page": 1, "chunk_id": "chunk-1", "preview": "64"}],
        }

    monkeypatch.setattr(main.rag, "answer_chat_turn", fake_answer)
    key = "visitor-key-placeholder-1234567890"
    response = client.post(
        "/chat",
        headers={"Authorization": f"Bearer {key}"},
        json={"chat_id": CHAT_ID, "message": "What is the head dimension?"},
    )

    assert response.status_code == 200
    assert response.json()["citations"] == [1]
    assert response.json()["sources"][0]["page"] == 1
    assert key not in response.text
    assert observed["api_key"] == key


def test_document_file_is_inline_and_tied_to_temporary_session(tmp_path):
    pdf_path = tmp_path / "lesson.pdf"
    pdf_path.write_bytes(b"%PDF-preview")
    main.documents.put(
        CHAT_ID,
        {
            "document_id": "preview-document",
            "filename": "lesson.pdf",
            "file_path": str(pdf_path),
            "_cleanup_directories": [],
        },
        1,
        byte_size=12,
    )

    response = client.get(f"/documents/{CHAT_ID}/file")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"].startswith("inline;")
    assert response.content == b"%PDF-preview"


def test_document_file_returns_404_after_session_is_cleared(tmp_path):
    pdf_path = tmp_path / "lesson.pdf"
    pdf_path.write_bytes(b"%PDF-preview")
    main.documents.put(
        CHAT_ID,
        {
            "document_id": "preview-document",
            "filename": "lesson.pdf",
            "file_path": str(pdf_path),
            "_cleanup_directories": [],
        },
        1,
    )
    main.documents.clear()

    assert client.get(f"/documents/{CHAT_ID}/file").status_code == 404


def test_upload_rejects_oversized_content(monkeypatch):
    monkeypatch.setattr(main, "MAX_FILE_BYTES", 8)

    response = client.post(
        f"/upload?chat_id={CHAT_ID}",
        files={"file": ("large.pdf", b"123456789", "application/pdf")},
    )

    assert response.status_code == 413


def test_cors_allows_configured_origin_and_authorization_header():
    response = client.options(
        "/chat",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
