"""Photos and short descriptions for the website.

- Destination photos: Unsplash (needs UNSPLASH_ACCESS_KEY; demo apps get 50 requests/hour, so
  results are cached for a day). Photographer credit is returned and must be shown.
- Place photo + description: Wikipedia (no key). A result is only accepted when the article's
  coordinates are close to the place, so "Kashi Art Cafe" never shows some other article.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx
from pydantic import BaseModel

from ..config import get_settings
from . import get_json
from .geo import haversine_km

log = logging.getLogger(__name__)

UNSPLASH_SEARCH = "https://api.unsplash.com/search/photos"
WIKI_API = "https://en.wikipedia.org/w/api.php"
UTM = "utm_source=trippilot&utm_medium=referral"
MAX_ARTICLE_DISTANCE_KM = 5.0


class Photo(BaseModel):
    url: str  # large image
    thumb: str
    alt: str = ""
    color: str | None = None  # dominant colour, for placeholders
    author: str
    author_url: str
    source: str  # "unsplash" | "wikipedia"
    source_url: str


class PlaceInfo(BaseModel):
    name: str
    title: str
    extract: str
    photo: Photo | None = None
    url: str


def destination_photos(query: str, count: int = 5) -> list[Photo]:
    key = get_settings().unsplash_access_key
    if not key:
        return []
    try:
        data = get_json(
            UNSPLASH_SEARCH,
            {"query": query, "per_page": count, "orientation": "landscape", "content_filter": "high"},
            ttl=24 * 3600,
            headers={"Authorization": f"Client-ID {key}", "Accept-Version": "v1"},
        )
    except (httpx.HTTPError, ValueError) as e:
        log.warning("Unsplash failed: %s", e)
        return []
    out = []
    for p in data.get("results", []):
        u = p["user"]
        out.append(Photo(
            url=p["urls"]["regular"], thumb=p["urls"]["small"],
            alt=p.get("alt_description") or query, color=p.get("color"),
            author=u["name"], author_url=f"{u['links']['html']}?{UTM}",
            source="unsplash", source_url=f"https://unsplash.com/?{UTM}",
        ))
    return out


def _wiki_lookup(query: str) -> dict[str, Any] | None:
    data = get_json(WIKI_API, {
        "action": "query", "format": "json", "generator": "search", "gsrsearch": query,
        "gsrlimit": 1, "prop": "pageimages|extracts|coordinates|info", "inprop": "url",
        "exintro": 1, "explaintext": 1, "exsentences": 2, "piprop": "thumbnail", "pithumbsize": 900,
    }, ttl=7 * 24 * 3600)
    pages = (data.get("query") or {}).get("pages") or {}
    return next(iter(pages.values()), None)


def place_info(name: str, destination: str, lat: float | None, lon: float | None) -> PlaceInfo | None:
    """Wikipedia summary + photo for a place we have located; None if no close match."""
    if lat is None or lon is None:
        return None
    try:
        page = _wiki_lookup(f"{name.split(',')[0]} {destination.split(',')[0]}")
    except (httpx.HTTPError, ValueError) as e:
        log.debug("Wikipedia failed for %s: %s", name, e)
        return None
    if not page or not page.get("coordinates"):
        return None
    c = page["coordinates"][0]
    if haversine_km(lat, lon, c["lat"], c["lon"]) > MAX_ARTICLE_DISTANCE_KM:
        return None
    url = page.get("fullurl") or f"https://en.wikipedia.org/?curid={page['pageid']}"
    photo = None
    if thumb := (page.get("thumbnail") or {}).get("source"):
        photo = Photo(url=thumb, thumb=thumb, alt=page["title"], author="Wikimedia Commons",
                      author_url=url, source="wikipedia", source_url=url)
    return PlaceInfo(name=name, title=page["title"], extract=page.get("extract", ""), photo=photo, url=url)
