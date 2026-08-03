from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
from threading import Lock
from time import monotonic
from typing import Any, Callable, Optional


@dataclass(frozen=True)
class StoredDocument:
    value: Any
    characters: int
    byte_size: int
    expires_at: float


class DocumentStore:
    """Small bounded in-memory store for temporary public demo sessions."""

    def __init__(
        self,
        *,
        ttl_seconds: int,
        max_sessions: int,
        max_total_characters: int,
        max_total_bytes: int = 0,
        on_remove: Optional[Callable[[Any], None]] = None,
    ) -> None:
        self._ttl_seconds = ttl_seconds
        self._max_sessions = max_sessions
        self._max_total_characters = max_total_characters
        self._max_total_bytes = max_total_bytes
        self._on_remove = on_remove
        self._documents: OrderedDict[str, StoredDocument] = OrderedDict()
        self._total_characters = 0
        self._total_bytes = 0
        self._lock = Lock()

    def put(
        self,
        chat_id: str,
        value: Any,
        characters: int,
        *,
        byte_size: int = 0,
    ) -> None:
        removed_values = []
        with self._lock:
            removed_values.extend(self._prune_expired())
            previous = self._documents.pop(chat_id, None)
            if previous:
                self._total_characters -= previous.characters
                self._total_bytes -= previous.byte_size
                removed_values.append(previous.value)

            while self._documents and (
                len(self._documents) >= self._max_sessions
                or self._total_characters + characters > self._max_total_characters
                or (
                    self._max_total_bytes > 0
                    and self._total_bytes + byte_size > self._max_total_bytes
                )
            ):
                _, removed = self._documents.popitem(last=False)
                self._total_characters -= removed.characters
                self._total_bytes -= removed.byte_size
                removed_values.append(removed.value)

            self._documents[chat_id] = StoredDocument(
                value=value,
                characters=characters,
                byte_size=byte_size,
                expires_at=monotonic() + self._ttl_seconds,
            )
            self._total_characters += characters
            self._total_bytes += byte_size
        self._clean_up(removed_values)

    def get(self, chat_id: str) -> Any:
        removed_values = []
        with self._lock:
            removed_values.extend(self._prune_expired())
            document = self._documents.get(chat_id)
            if document is None:
                value = None
            else:
                self._documents.move_to_end(chat_id)
                value = document.value
        self._clean_up(removed_values)
        return value

    def clear(self) -> None:
        with self._lock:
            removed_values = [document.value for document in self._documents.values()]
            self._documents.clear()
            self._total_characters = 0
            self._total_bytes = 0
        self._clean_up(removed_values)

    def _prune_expired(self) -> list[Any]:
        now = monotonic()
        expired = [
            chat_id
            for chat_id, document in self._documents.items()
            if document.expires_at <= now
        ]
        removed_values = []
        for chat_id in expired:
            removed = self._documents.pop(chat_id)
            self._total_characters -= removed.characters
            self._total_bytes -= removed.byte_size
            removed_values.append(removed.value)
        return removed_values

    def _clean_up(self, values: list[Any]) -> None:
        if self._on_remove is None:
            return
        for value in values:
            try:
                self._on_remove(value)
            except Exception:
                # Cleanup must never make an otherwise valid store operation fail.
                continue
