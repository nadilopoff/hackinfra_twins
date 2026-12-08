"""Tests unitarios de helpers de seguridad (integrado desde Spark 4bbf3f0927, 92/100)."""
from __future__ import annotations

from backend.app.security import DEFAULT_ALLOWED_ORIGINS, allowed_origins, hash_phone, normalize_sid


def test_normalize_sid_accepts_valid_and_rejects_injections():
    assert normalize_sid(" abc123 ") == "ABC123"
    assert normalize_sid("Z9Y8X7") == "Z9Y8X7"
    for bad in (None, "", "ABC12", "ABC1234", "../etc", "ABC123?x=1", "AB%3F12", "ABC/12"):
        assert normalize_sid(bad) is None


def test_allowed_origins_rejects_wildcards_and_strips_slashes(monkeypatch):
    monkeypatch.setenv("NUD0_ALLOWED_ORIGINS", "")
    assert allowed_origins() == list(DEFAULT_ALLOWED_ORIGINS)

    monkeypatch.setenv("NUD0_ALLOWED_ORIGINS", "*, *")
    assert allowed_origins() == list(DEFAULT_ALLOWED_ORIGINS)

    monkeypatch.setenv("NUD0_ALLOWED_ORIGINS", "https://app.nud0.cl/, *, http://localhost:3000/")
    assert allowed_origins() == ["https://app.nud0.cl", "http://localhost:3000"]


def test_hash_phone_is_deterministic_peppered_and_non_leaky(monkeypatch):
    monkeypatch.setenv("NUD0_PHONE_PEPPER", "pepper-a")
    h1 = hash_phone("+56912345678")
    h2 = hash_phone("+56912345678")
    assert h1 == h2
    assert len(h1) == 24
    assert "12345678" not in h1
    assert int(h1, 16) >= 0

    monkeypatch.setenv("NUD0_PHONE_PEPPER", "pepper-b")
    assert hash_phone("+56912345678") != h1
