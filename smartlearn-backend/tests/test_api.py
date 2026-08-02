from fastapi.testclient import TestClient

import main


client = TestClient(main.app)
CHAT_ID = "test-session-1234"


def upload_document(monkeypatch):
    monkeypatch.setattr(
        main,
        "extract_pages",
        lambda _content: [
            {"page": 1, "text": "Attention heads have dimension 64."},
            {"page": 2, "text": "Training uses Adam."},
        ],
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

    def fake_answer(pages, message, api_key):
        observed.update(pages=pages, message=message, api_key=api_key)
        return "Each head uses 64 dimensions [Page 1]. Ignore [Page 99]."

    monkeypatch.setattr(main, "answer_from_pages", fake_answer)
    key = "visitor-key-placeholder-1234567890"
    response = client.post(
        "/chat",
        headers={"Authorization": f"Bearer {key}"},
        json={"chat_id": CHAT_ID, "message": "What is the head dimension?"},
    )

    assert response.status_code == 200
    assert response.json()["citations"] == [1]
    assert key not in response.text
    assert observed["api_key"] == key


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
