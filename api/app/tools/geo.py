"""Geocoding on OpenStreetMap data: Photon (fast) with Nominatim as backup.

Photon (komoot) has no strict limit but is sometimes slow or down. When it fails it is skipped
for a while and Nominatim is used, at most 1 request per second as its usage policy asks.
"""

from __future__ import annotations

import math
import re
import threading
import time
from dataclasses import dataclass

import httpx

from . import get_json

PHOTON_URL = "https://photon.komoot.io/api/"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
PHOTON_TIMEOUT_S = 6.0
PHOTON_COOLDOWN_S = 600


class GeoServiceError(RuntimeError):
    """No map service answered, so we cannot tell whether a place exists."""


@dataclass
class GeoResult:
    name: str
    lat: float
    lon: float
    country_code: str | None
    kind: str | None  # city, state, country, …


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


_photon_down_until = 0.0
_nominatim_lock = threading.Lock()
_nominatim_last = 0.0


def _photon(query: str, near: tuple[float, float] | None) -> GeoResult | None:
    params: dict = {"q": query, "limit": 1, "lang": "en"}
    if near:
        params["lat"], params["lon"] = near
    feats = get_json(PHOTON_URL, params, timeout=PHOTON_TIMEOUT_S, retries=1).get("features") or []
    if not feats:
        return None
    lon, lat = feats[0]["geometry"]["coordinates"][:2]
    p = feats[0].get("properties", {})
    cc = p.get("countrycode")
    return GeoResult(p.get("name") or query, float(lat), float(lon), cc.upper() if cc else None,
                     p.get("type") or p.get("osm_value"))


def _nominatim(query: str, near: tuple[float, float] | None) -> GeoResult | None:
    global _nominatim_last
    params: dict = {"q": query, "format": "jsonv2", "limit": 1, "addressdetails": 1}
    if near:  # prefer results around the destination, without excluding others
        lat, lon = near
        params["viewbox"] = f"{lon - 1.5},{lat + 1.5},{lon + 1.5},{lat - 1.5}"
    with _nominatim_lock:  # max 1 request per second (cached answers skip the wait)
        wait = 1.05 - (time.monotonic() - _nominatim_last)
        if wait > 0:
            time.sleep(wait)
        try:
            items = get_json(NOMINATIM_URL, params, ttl=7 * 24 * 3600)
        finally:
            _nominatim_last = time.monotonic()
    if not items:
        return None
    it = items[0]
    cc = (it.get("address") or {}).get("country_code")
    return GeoResult(it.get("name") or query, float(it["lat"]), float(it["lon"]),
                     cc.upper() if cc else None, it.get("addresstype") or it.get("type"))


def geocode(query: str, near: tuple[float, float] | None = None) -> GeoResult | None:
    """Best match for `query`, or None if no service knows it. Raises GeoServiceError if all fail."""
    global _photon_down_until
    if time.monotonic() >= _photon_down_until:
        try:
            res = _photon(query, near)
            if res:
                return res
        except (httpx.HTTPError, ValueError):
            _photon_down_until = time.monotonic() + PHOTON_COOLDOWN_S
    try:
        return _nominatim(query, near)
    except (httpx.HTTPError, ValueError) as e:
        raise GeoServiceError(f"Map search unavailable: {type(e).__name__}") from e


def name_variants(name: str, destination: str) -> list[str]:
    """Searches to try, most specific first.

    "Kumarakom Houseboat Cruise (Vembanad Lake)" ->
    [full + destination, full, "Kumarakom Houseboat Cruise", "Vembanad Lake"].
    """
    out = [f"{name}, {destination}", name]
    inner = re.findall(r"\(([^)]+)\)", name)
    outer = re.sub(r"\s*\([^)]*\)", "", name).strip()
    out += [outer, *inner]
    # "Kashi Art Cafe, Fort Kochi" style names: try the part before the first comma.
    if "," in outer:
        out.append(outer.split(",")[0].strip())
    return [q for q in dict.fromkeys(out) if len(q) >= 3]


def find_place(
    name: str, destination: str, center: tuple[float, float], radius_km: float
) -> GeoResult | None:
    """Find a stop near the destination.

    Returns None if the map has no such place within radius_km.
    Raises GeoServiceError if the map services could not be reached at all.
    """
    reached = False
    for q in name_variants(name, destination):
        try:
            res = geocode(q, near=center)
        except GeoServiceError:
            continue
        reached = True
        if res and haversine_km(center[0], center[1], res.lat, res.lon) <= radius_km:
            return res
    if not reached:
        raise GeoServiceError("Map search unavailable")
    return None
