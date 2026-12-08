"""Daily weather from Open-Meteo. Forecast within 16 days; otherwise last year's same dates."""

from __future__ import annotations

from datetime import date, timedelta

from ..schemas import DayWeather
from . import get_json

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
FORECAST_DAYS = 16

# WMO weather codes -> short text
_WMO = {
    0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Rain showers", 81: "Rain showers", 82: "Violent showers",
    85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm", 96: "Thunderstorm, hail",
    99: "Thunderstorm, hail",
}


def describe(code: int | None) -> str:
    return _WMO.get(int(code), "Unknown") if code is not None else ""


def _rain_prob_from_mm(mm: float | None) -> float | None:
    """Rough rain chance from last year's rainfall, used only when no forecast exists."""
    if mm is None:
        return None
    if mm >= 10:
        return 85
    if mm >= 2:
        return 60
    if mm >= 0.5:
        return 35
    return 10


def daily_weather(lat: float, lon: float, start: date, days: int, today: date | None = None) -> list[DayWeather]:
    today = today or date.today()
    end = start + timedelta(days=days - 1)
    common = {"latitude": lat, "longitude": lon, "timezone": "auto"}

    if start >= today and end < today + timedelta(days=FORECAST_DAYS):
        d = get_json(FORECAST_URL, {
            **common,
            "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
            "start_date": start.isoformat(), "end_date": end.isoformat(),
        }, ttl=1800)["daily"]
        return [
            DayWeather(
                temp_max=d["temperature_2m_max"][i], temp_min=d["temperature_2m_min"][i],
                rain_prob=d["precipitation_probability_max"][i],
                summary=describe(d["weather_code"][i]), source="forecast",
            )
            for i in range(len(d["time"]))
        ]

    # Beyond the forecast: same dates last year (or the year before, if not yet archived).
    years_back = 1 if end.replace(year=end.year - 1) < today - timedelta(days=5) else 2
    try:
        s0, e0 = start.replace(year=start.year - years_back), end.replace(year=end.year - years_back)
    except ValueError:  # 29 Feb
        s0 = start - timedelta(days=365 * years_back)
        e0 = s0 + timedelta(days=days - 1)
    d = get_json(ARCHIVE_URL, {
        **common,
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code",
        "start_date": s0.isoformat(), "end_date": e0.isoformat(),
    })["daily"]
    return [
        DayWeather(
            temp_max=d["temperature_2m_max"][i], temp_min=d["temperature_2m_min"][i],
            rain_prob=_rain_prob_from_mm(d["precipitation_sum"][i]),
            summary=describe(d["weather_code"][i]), source="last_year",
        )
        for i in range(len(d["time"]))
    ]
