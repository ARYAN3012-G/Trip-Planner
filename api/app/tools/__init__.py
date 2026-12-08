"""Real-world data tools. All free, no API keys: Photon, Open-Meteo, OSRM, Nager.Date."""

from __future__ import annotations

import json
import logging
import threading
import time
from typing import Any

import httpx

from ..config import get_settings

log = logging.getLogger(__name__)

_cache: dict[str, tuple[float, Any]] = {}
_cache_lock = threading.Lock()
CACHE_TTL_S = 6 * 3600


def get_json(
    url: str,
    params: dict[str, Any] | None = None,
    ttl: float = CACHE_TTL_S,
    timeout: float | None = None,
    retries: int = 2,
    headers: dict[str, str] | None = None,
) -> Any:
    """GET a JSON URL with an in-memory cache; `retries` attempts in all. Raises httpx errors."""
    key = url + "?" + json.dumps(params or {}, sort_keys=True, default=str)
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]

    s = get_settings()
    last: Exception | None = None
    for attempt in range(max(retries, 1)):
        try:
            r = httpx.get(
                url, params=params, timeout=timeout or s.http_timeout_s, headers={"User-Agent": s.user_agent, **(headers or {})}
            )
            r.raise_for_status()
            data = r.json()
            with _cache_lock:
                _cache[key] = (now, data)
            return data
        except (httpx.HTTPError, ValueError) as e:
            last = e
            if isinstance(e, httpx.HTTPStatusError) and e.response.status_code < 500:
                break  # 4xx will not get better on retry
            if attempt + 1 < retries:
                time.sleep(0.8 * (attempt + 1))
    assert last is not None
    raise last
