"""The per-visitor limit on AI endpoints."""

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.main import RateLimiter


def _req(ip: str) -> Request:
    return Request({"type": "http", "headers": [(b"x-forwarded-for", ip.encode())], "client": ("10.0.0.1", 1)})


def test_limit_per_visitor():
    lim = RateLimiter(2, "new plans")
    lim.check(_req("1.1.1.1"))
    lim.check(_req("1.1.1.1"))
    with pytest.raises(HTTPException) as e:
        lim.check(_req("1.1.1.1"))
    assert e.value.status_code == 429
    lim.check(_req("2.2.2.2"))  # another visitor is unaffected


def test_zero_means_no_limit():
    lim = RateLimiter(0, "new plans")
    for _ in range(50):
        lim.check(_req("1.1.1.1"))
