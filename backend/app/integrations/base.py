"""Base común de integraciones: caché en disco, timeout 5 s, fallback a mock. Nunca expone el valor de una key."""
from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from ..config import CACHE

load_dotenv()
TIMEOUT_SEC = 5.0


class Integration:
    name: str = "base"
    env_keys: tuple[str, ...] = ()

    @property
    def configured(self) -> bool:
        return all(os.getenv(k) for k in self.env_keys)

    def key_status(self) -> dict[str, str]:
        return {k: ("presente" if os.getenv(k) else "ausente") for k in self.env_keys}

    def _cache_path(self, payload: Any) -> Path:
        h = hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        return CACHE / self.name / f"{h}.json"

    def cache_get(self, payload: Any) -> Any | None:
        p = self._cache_path(payload)
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None

    def cache_put(self, payload: Any, value: Any) -> None:
        p = self._cache_path(payload)
        try:  # en Vercel el disco es de solo lectura: el caché es una optimización, nunca un punto de falla
            p.parent.mkdir(parents=True, exist_ok=True)
        except OSError:
            return
        try:
            p.write_text(json.dumps({"cachedAt": datetime.now(timezone.utc).isoformat(), "payload": payload, "value": value}, ensure_ascii=False, indent=1), encoding="utf-8")
        except OSError:
            pass

    def snapshot(self, filename: str) -> Any | None:
        p = CACHE / filename
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
