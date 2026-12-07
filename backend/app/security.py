"""Controles de seguridad, observabilidad estructurada y rate limiting para la API nud0."""
from __future__ import annotations

import contextvars
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import sys
import threading
import time
import uuid
from collections import deque
from typing import Any, Callable

import httpx
from fastapi import HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response

# ---------- Contexto de correlación ----------
REQUEST_ID_CTX: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
ENTRY_POINT_CTX: contextvars.ContextVar[str] = contextvars.ContextVar("entry_point", default="http")

_REQ_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
SID_RE = re.compile(r"^[A-Z0-9]{6}$")

MAX_BODY_BYTES = 262_144  # 256 KB
DEFAULT_ALLOWED_ORIGINS = (
    "https://nudocero.vercel.app",
    "https://nudocero-web.vercel.app",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)

# Secreto efímero de respaldo si no hay pepper configurado (evita SHA-256 sin sal)
_EPHEMERAL_PEPPER = secrets.token_hex(32)


def _build_logger() -> logging.Logger:
    logger = logging.getLogger("nud0.api")
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stderr)
        handler.setFormatter(logging.Formatter("%(message)s"))
        logger.addHandler(handler)
    logger.setLevel(os.getenv("NUD0_LOG_LEVEL", "INFO").upper())
    logger.propagate = False
    return logger


_LOGGER = _build_logger()


def log_event(level: str, event: str, **fields: Any) -> None:
    """Emite un evento JSON estructurado con requestId y entryPoint. Nunca registrar secretos ni PII."""
    record = {
        "ts": round(time.time(), 3),
        "level": level.lower(),
        "event": event,
        "requestId": REQUEST_ID_CTX.get(),
        "entryPoint": ENTRY_POINT_CTX.get(),
        **fields,
    }
    msg = json.dumps(record, ensure_ascii=False, default=str)
    lvl = "warning" if level.lower() == "warn" else level.lower()
    getattr(_LOGGER, lvl, _LOGGER.info)(msg)


def allowed_origins() -> list[str]:
    """Lista explícita de orígenes CORS permitidos (sin comodines *.vercel.app)."""
    raw = (os.getenv("NUD0_ALLOWED_ORIGINS") or "").strip()
    if not raw:
        return list(DEFAULT_ALLOWED_ORIGINS)
    out = [o.strip().rstrip("/") for o in raw.split(",") if o.strip() and o.strip() != "*"]
    return out or list(DEFAULT_ALLOWED_ORIGINS)


def normalize_sid(sid: str | None) -> str | None:
    """Valida estrictamente un código de sesión de 6 caracteres alfanuméricos."""
    if not isinstance(sid, str):
        return None
    cand = sid.strip().upper()
    return cand if SID_RE.fullmatch(cand) else None


def hash_phone(phone: str) -> str:
    """Hash irreversible con HMAC-SHA256 y pepper de servidor (no almacena números ni SHA-256 sin sal)."""
    pepper = os.getenv("NUD0_PHONE_PEPPER") or os.getenv("KAPSO_WEBHOOK_SECRET") or _EPHEMERAL_PEPPER
    return hmac.new(pepper.encode("utf-8"), phone.encode("utf-8"), hashlib.sha256).hexdigest()[:24]


def client_ip(request: Request) -> str:
    xff = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
    if xff:
        return xff[:64]
    if request.client and request.client.host:
        return request.client.host[:64]
    return "unknown"


# ---------- Rate limiting (Upstash Redis si existe; memoria acotada de respaldo) ----------
_RL_LOCK = threading.Lock()
_RL_MEM: dict[str, deque[float]] = {}
_RL_MAX_KEYS = 4096


def reset_rate_limits() -> None:
    """Limpia el estado en memoria del rate limiter (útil para tests)."""
    with _RL_LOCK:
        _RL_MEM.clear()


def _redis_credentials() -> tuple[str, str] | None:
    url = os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("KV_REST_API_URL")
    tok = os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("KV_REST_API_TOKEN")
    if url and tok and url.startswith("https://"):
        return url.rstrip("/"), tok
    return None


def _rate_limit_redis(key: str, max_requests: int, window_sec: int) -> tuple[bool, int, int] | None:
    creds = _redis_credentials()
    if not creds:
        return None
    try:
        headers = {"Authorization": f"Bearer {creds[1]}"}
        r = httpx.post(creds[0], headers=headers, json=["INCR", key], timeout=2.0)
        r.raise_for_status()
        count = int(r.json().get("result", 0))
        if count == 1:
            httpx.post(creds[0], headers=headers, json=["EXPIRE", key, str(window_sec)], timeout=2.0)
        remaining = max(0, max_requests - count)
        return count <= max_requests, remaining, window_sec
    except (httpx.HTTPError, ValueError, TypeError):
        return None


def _rate_limit_memory(key: str, max_requests: int, window_sec: int) -> tuple[bool, int, int]:
    now = time.monotonic()
    cutoff = now - window_sec
    with _RL_LOCK:
        if len(_RL_MEM) >= _RL_MAX_KEYS and key not in _RL_MEM:
            # Evict stale buckets first, then oldest bucket
            stale = [k for k, q in _RL_MEM.items() if not q or q[-1] < cutoff]
            for k in stale:
                _RL_MEM.pop(k, None)
            if len(_RL_MEM) >= _RL_MAX_KEYS:
                _RL_MEM.pop(next(iter(_RL_MEM)), None)
        q = _RL_MEM.setdefault(key, deque())
        while q and q[0] <= cutoff:
            q.popleft()
        if len(q) >= max_requests:
            retry_after = max(1, int(window_sec - (now - q[0])) + 1)
            return False, 0, retry_after
        q.append(now)
        return True, max(0, max_requests - len(q)), window_sec


def rate_limit(bucket: str, max_requests: int, window_sec: int = 60) -> Callable[[Request], None]:
    """Dependencia FastAPI de rate limiting por IP y bucket."""
    def _dep(request: Request) -> None:
        if os.getenv("NUD0_DISABLE_RATE_LIMIT") == "1":
            return
        ip = client_ip(request)
        key = f"nud0:rl:{bucket}:{hashlib.sha256(ip.encode()).hexdigest()[:16]}"
        res = _rate_limit_redis(key, max_requests, window_sec)
        if res is None:
            res = _rate_limit_memory(key, max_requests, window_sec)
        allowed, remaining, retry_after = res
        request.state.rate_limit_headers = {
            "X-RateLimit-Limit": str(max_requests),
            "X-RateLimit-Remaining": str(remaining),
        }
        if not allowed:
            log_event("warn", "rate_limit_exceeded", bucket=bucket, statusCode=429)
            raise HTTPException(
                status_code=429,
                detail="Demasiadas solicitudes. Intenta nuevamente en unos segundos.",
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(max_requests),
                    "X-RateLimit-Remaining": "0",
                },
            )

    return _dep


def require_api_key(request: Request) -> None:
    """Si NUD0_API_KEY está configurada en producción, exige X-API-Key o Bearer token válido."""
    expected = (os.getenv("NUD0_API_KEY") or "").strip()
    if not expected:
        return
    provided = (request.headers.get("x-api-key") or "").strip()
    if not provided:
        auth = (request.headers.get("authorization") or "").strip()
        if auth.lower().startswith("bearer "):
            provided = auth[7:].strip()
    if not provided or not hmac.compare_digest(provided, expected):
        log_event("warn", "api_key_rejected", path=request.url.path, statusCode=401)
        raise HTTPException(status_code=401, detail="API key inválida o ausente.")


# ---------- Middleware de cabeceras de seguridad, límite de cuerpo y observabilidad ----------
_NO_STORE_PREFIXES = ("/api/remote", "/api/whatsapp", "/api/what-if", "/api/ficha", "/api/agent", "/api/health")


class SecurityAndObservabilityMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        raw_req_id = (request.headers.get("x-request-id") or "").strip()
        req_id = raw_req_id if _REQ_ID_RE.fullmatch(raw_req_id) else uuid.uuid4().hex[:16]
        t_req = REQUEST_ID_CTX.set(req_id)
        t_ep = ENTRY_POINT_CTX.set("webhook" if request.url.path.startswith("/api/whatsapp") else "http")
        t0 = time.perf_counter()

        try:
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > MAX_BODY_BYTES:
                        log_event("warn", "body_too_large", path=request.url.path, statusCode=413)
                        return JSONResponse({"detail": "Cuerpo de solicitud demasiado grande."}, status_code=413,
                                            headers={"X-Request-ID": req_id})
                except ValueError:
                    return JSONResponse({"detail": "Content-Length inválido."}, status_code=400,
                                        headers={"X-Request-ID": req_id})

            response = await call_next(request)
            response.headers["X-Request-ID"] = req_id
            response.headers.setdefault("X-Content-Type-Options", "nosniff")
            response.headers.setdefault("X-Frame-Options", "DENY")
            response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
            response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
            if request.url.path.startswith(_NO_STORE_PREFIXES):
                response.headers.setdefault("Cache-Control", "no-store")
            for k, v in getattr(request.state, "rate_limit_headers", {}).items():
                response.headers.setdefault(k, v)

            route = request.scope.get("route")
            route_tmpl = getattr(route, "path", request.url.path)
            duration_ms = round((time.perf_counter() - t0) * 1000, 1)
            log_event(
                "warn" if response.status_code >= 400 else "info",
                "http_request",
                method=request.method,
                route=route_tmpl,
                statusCode=response.status_code,
                statusClass=f"{response.status_code // 100}xx",
                durationMs=duration_ms,
            )
            return response
        finally:
            REQUEST_ID_CTX.reset(t_req)
            ENTRY_POINT_CTX.reset(t_ep)
