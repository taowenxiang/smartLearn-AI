from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
from threading import Lock
from time import monotonic


@dataclass(frozen=True)
class StoredDocument:
    pages: list[dict]
    characters: int
    expires_at: float


class DocumentStore:
    """Small bounded in-memory store for temporary public demo sessions."""

    def __init__(
        self,
        *,
        ttl_seconds: int,
        max_sessions: int,
        max_total_characters: int,
    ) -> None:
        self._ttl_seconds = ttl_seconds
        self._max_sessions = max_sessions
        self._max_total_characters = max_total_characters
        self._documents: OrderedDict[str, StoredDocument] = OrderedDict()
        self._total_characters = 0
        self._lock = Lock()

    def put(self, chat_id: str, pages: list[dict], characters: int) -> None:
        with self._lock:
            self._prune_expired()
            previous = self._documents.pop(chat_id, None)
            if previous:
                self._total_characters -= previous.characters

            while self._documents and (
                len(self._documents) >= self._max_sessions
                or self._total_characters + characters > self._max_total_characters
            ):
                _, removed = self._documents.popitem(last=False)
                self._total_characters -= removed.characters

            self._documents[chat_id] = StoredDocument(
                pages=pages,
                characters=characters,
                expires_at=monotonic() + self._ttl_seconds,
            )
            self._total_characters += characters

    def get(self, chat_id: str) -> list[dict] | None:
        with self._lock:
            self._prune_expired()
            document = self._documents.get(chat_id)
            if document is None:
                return None
            self._documents.move_to_end(chat_id)
            return document.pages

    def clear(self) -> None:
        with self._lock:
            self._documents.clear()
            self._total_characters = 0

    def _prune_expired(self) -> None:
        now = monotonic()
        expired = [
            chat_id
            for chat_id, document in self._documents.items()
            if document.expires_at <= now
        ]
        for chat_id in expired:
            removed = self._documents.pop(chat_id)
            self._total_characters -= removed.characters
