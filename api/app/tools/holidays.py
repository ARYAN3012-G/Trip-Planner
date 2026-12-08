"""Public holidays from Nager.Date. Some countries (e.g. India) are not covered: returns {}."""

from __future__ import annotations

from datetime import date

from . import get_json

NAGER_URL = "https://date.nager.at/api/v3/PublicHolidays/{year}/{cc}"


def holidays_between(country_code: str | None, start: date, end: date) -> dict[date, str]:
    if not country_code:
        return {}
    out: dict[date, str] = {}
    for year in sorted({start.year, end.year}):
        try:
            items = get_json(NAGER_URL.format(year=year, cc=country_code), ttl=7 * 24 * 3600)
        except Exception:
            return {}
        for h in items or []:
            d = date.fromisoformat(h["date"])
            if start <= d <= end:
                out[d] = h.get("localName") or h.get("name", "Holiday")
    return out
