from services.store import DocumentStore


def test_store_evicts_oldest_session_at_capacity():
    store = DocumentStore(
        ttl_seconds=60,
        max_sessions=2,
        max_total_characters=100,
    )
    store.put("session-1", [{"page": 1, "text": "one"}], 3)
    store.put("session-2", [{"page": 1, "text": "two"}], 3)
    store.put("session-3", [{"page": 1, "text": "three"}], 5)

    assert store.get("session-1") is None
    assert store.get("session-2") is not None
    assert store.get("session-3") is not None


def test_store_replaces_existing_session_without_double_counting():
    store = DocumentStore(
        ttl_seconds=60,
        max_sessions=2,
        max_total_characters=10,
    )
    store.put("session-1", [{"page": 1, "text": "12345678"}], 8)
    store.put("session-1", [{"page": 1, "text": "12"}], 2)
    store.put("session-2", [{"page": 1, "text": "12345678"}], 8)

    assert store.get("session-1") is not None
    assert store.get("session-2") is not None
