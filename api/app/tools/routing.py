"""Travel times between stops: OSRM public server (driving), straight-line fallback."""

from __future__ import annotations

from . import get_json
from .geo import haversine_km

OSRM_TABLE_URL = "https://router.project-osrm.org/table/v1/driving/"


def estimate_minutes(km: float) -> int:
    """Fallback: straight line x1.4 for roads, 25 km/h average in town, 5 min minimum."""
    return max(5, round(km * 1.4 / 25 * 60))


def leg_minutes(points: list[tuple[float, float]]) -> list[int]:
    """Minutes for each consecutive leg: points[0]->points[1], points[1]->points[2], …"""
    if len(points) < 2:
        return []
    coords = ";".join(f"{lon:.6f},{lat:.6f}" for lat, lon in points)
    try:
        data = get_json(OSRM_TABLE_URL + coords, {"annotations": "duration"})
        m = data["durations"]
        out = []
        for i in range(len(points) - 1):
            sec = m[i][i + 1]
            out.append(max(5, round(sec / 60)) if sec is not None else estimate_minutes(
                haversine_km(*points[i], *points[i + 1])))
        return out
    except Exception:
        return [estimate_minutes(haversine_km(*points[i], *points[i + 1])) for i in range(len(points) - 1)]
