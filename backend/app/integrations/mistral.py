"""Mistral AI (JSON mode). /api/what-if (texto → SimulationRequest) y /api/ficha.

STUB: NO llama la API todavía (checkpoint 06:00). Interfaz + caché en disco + fallback.
"""
from __future__ import annotations

from typing import Any

from .base import TIMEOUT_SEC, Integration  # noqa: F401  (TIMEOUT_SEC se usará en la llamada real)


class MistralClient(Integration):
    name = "mistral"
    env_keys = ('MISTRAL_API_KEY',)

    def complete_json(self, payload: dict[str, Any], fallback: Any) -> tuple[Any, str]:
        """Devuelve (resultado, source). source ∈ {"live", "cached_snapshot", "mock"}."""
        cached = self.cache_get(payload)
        if cached is not None:
            return cached["value"], "cached_snapshot"
        # TODO(06:00): llamada real con httpx y timeout=TIMEOUT_SEC; si falla/timeout -> fallback.
        return fallback, "mock"


client = MistralClient()
