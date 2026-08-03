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


def test_store_evicts_by_file_bytes_and_cleans_removed_values():
    removed = []
    store = DocumentStore(
        ttl_seconds=60,
        max_sessions=3,
        max_total_characters=100,
        max_total_bytes=10,
        on_remove=removed.append,
    )
    first = {"name": "first"}
    second = {"name": "second"}

    store.put("session-1", first, 3, byte_size=8)
    store.put("session-2", second, 3, byte_size=5)

    assert store.get("session-1") is None
    assert store.get("session-2") is second
    assert removed == [first]


def test_store_clear_cleans_every_session():
    removed = []
    store = DocumentStore(
        ttl_seconds=60,
        max_sessions=2,
        max_total_characters=100,
        on_remove=removed.append,
    )
    store.put("session-1", "one", 3)
    store.put("session-2", "two", 3)

    store.clear()

    assert removed == ["one", "two"]
    assert store.get("session-1") is None
