"""Croma (api.croma.run): datos públicos oficiales de Chile + búsqueda/extracción web, como JSON tipado.

Usamos:
- Ley Chile (BCN): normas y artículos citables para permisos (Ley de Concesiones, IMIV, Ley de Tránsito, OGUC).
- Contraloría: dictámenes sobre concesiones / modificaciones de contrato.
- Red Movilidad: paraderos y recorridos de buses en torno al nudo (pasajeros afectados por la obra).
- Global web-search / extract / research: tarifas TAG, obras, costos de referencia, precios sociales.

Reglas: cada respuesta se guarda en caché de disco (backend/data/cache/croma/). En la API en vivo el timeout es 5 s y
se cae al snapshot; el script de cosecha (scripts/harvest_croma.py) usa timeouts largos y llena el caché.
Costos: dataset = 1 crédito, live lookup = 10 créditos. Un acierto de caché propio no gasta nada.
"""
from __future__ import annotations

import os
from typing import Any

import httpx

from .base import TIMEOUT_SEC, Integration

BASE_URL = "https://api.croma.run"


class CromaError(RuntimeError):
    pass


class CromaClient(Integration):
    name = "croma"
    env_keys = ("CROMA_API_KEY",)
    default_timeout: float = TIMEOUT_SEC  # la cosecha offline lo sube (scripts/harvest_croma.py)

    def post(self, path: str, payload: dict[str, Any], timeout: float | None = None, use_cache: bool = True) -> dict:
        """POST a un endpoint de Croma. Devuelve `data` (sin el sobre). Usa caché de disco si existe."""
        key = {"path": path, "payload": payload}
        if use_cache:
            cached = self.cache_get(key)
            if cached is not None:
                return cached["value"]
        api_key = os.getenv("CROMA_API_KEY")
        if not api_key:
            raise CromaError("CROMA_API_KEY ausente")
        try:
            r = httpx.post(
                BASE_URL + path,
                json=payload,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                timeout=max(timeout or 0, self.default_timeout),
            )
        except httpx.HTTPError as e:
            raise CromaError(f"{path} → {type(e).__name__}: {e}") from e
        if r.status_code >= 400:
            raise CromaError(f"{path} → HTTP {r.status_code}: {r.text[:300]}")
        body = r.json()
        data = body.get("data", body)
        self.cache_put(key, data)
        self.last_remaining = r.headers.get("x-ratelimit-remaining")
        return data

    # --- Ley Chile ---
    def norms_search(self, query: str | None = None, **kw) -> dict:
        return self.post("/cl/leychile/norms-search/v1", {k: v for k, v in {"query": query, **kw}.items() if v is not None})

    def norm(self, norm_id: str, offset: int = 0, limit: int = 100) -> dict:
        return self.post("/cl/leychile/norm/v1", {"norm_id": norm_id, "offset": offset, "limit": limit})

    def articles_search(self, query: str, norm_id: str | None = None, per_page: int = 10) -> dict:
        p = {"query": query, "per_page": per_page}
        if norm_id:
            p["norm_id"] = norm_id
        return self.post("/cl/leychile/articles-search/v1", p)

    # --- Contraloría ---
    def dictamenes_search(self, query: str, per_page: int = 10, **kw) -> dict:
        return self.post("/cl/contraloria-cl/dictamenes-search/v1", {"query": query, "per_page": per_page, **kw})

    # --- Red Movilidad ---
    def stops_near(self, lat: float, lon: float, radius_m: int = 600, per_page: int = 50) -> dict:
        return self.post("/cl/red-movilidad/stops-search/v1", {"latitude": lat, "longitude": lon, "radius_m": radius_m, "per_page": per_page})

    def route(self, route_id: str, include_geometry: bool = False) -> dict:
        return self.post("/cl/red-movilidad/route/v1", {"route_id": route_id, "include_geometry": include_geometry})

    # --- Global ---
    def web_search(self, query: str, limit: int = 8, timeout: float = 30) -> dict:
        return self.post("/global/web-search/v1", {"query": query, "limit": limit}, timeout=timeout)

    def extract_markdown(self, url: str, effort: str = "standard", timeout: float = 60) -> dict:
        return self.post("/global/extract/markdown/v1", {"url": url, "effort": effort, "include_metadata": True}, timeout=timeout)

    def extract_json(self, url: str, json_schema: dict, effort: str = "standard", timeout: float = 60) -> dict:
        return self.post("/global/extract/json/v1", {"url": url, "json_schema": json_schema, "effort": effort}, timeout=timeout)

    def research(self, query: str, timeout: float = 120) -> dict:
        return self.post("/global/research/v1", {"query": query}, timeout=timeout)

    # compatibilidad con la interfaz stub
    def legal_citations(self, payload: dict[str, Any], fallback: Any) -> tuple[Any, str]:
        cached = self.cache_get(payload)
        if cached is not None:
            return cached["value"], "cached_snapshot"
        return fallback, "mock"


client = CromaClient()
