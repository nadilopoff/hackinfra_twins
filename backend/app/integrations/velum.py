"""Velum Labs (inferencia LLM). Usado por /api/optimize para proponer/refinar variantes.

STUB: NO llama la API todavía (checkpoint 06:00). Interfaz + caché en disco + fallback.
"""
from __future__ import annotations

from typing import Any

from .base import TIMEOUT_SEC, Integration  # noqa: F401  (TIMEOUT_SEC se usará en la llamada real)


class VelumClient(Integration):
    name = "velum"
    env_keys = ('VELUM_API_KEY', 'VELUM_BASE_URL', 'VELUM_MODEL',)

    def propose_variants(self, payload: dict[str, Any], fallback: Any) -> tuple[Any, str]:
        """Devuelve (resultado, source). source ∈ {"live", "cached_snapshot", "mock"}."""
        cached = self.cache_get(payload)
        if cached is not None:
            return cached["value"], "cached_snapshot"
        # TODO(06:00): llamada real con httpx y timeout=TIMEOUT_SEC; si falla/timeout -> fallback.
        return fallback, "mock"


client = VelumClient()

# TODO(velum): el endpoint, el formato (¿compatible con OpenAI /v1/chat/completions?) y los modelos NO están
# confirmados por la organización. Mantener este cliente delgado: toda llamada a Velum pasa por
# VelumClient.propose_variants para cambiar el formato en un solo lugar.
