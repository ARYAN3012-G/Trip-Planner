"""Prompts for drafting and fixing itineraries, and for reading a free-text request."""

from __future__ import annotations

import json
from datetime import date

from ..schemas import DayWeather, Issue, Itinerary, TripRequest

ITINERARY_SHAPE = """{
  "title": "short catchy trip title",
  "summary": "2-3 sentences",
  "accommodation_per_night": 0,   // whole group, trip currency, realistic for the budget
  "transport_estimate": 0,        // intercity/airport/local transport for the whole trip
  "tips": ["practical local tips: transport, safety, etiquette, money"],
  "days": [
    {
      "day": 1,
      "theme": "short theme",
      "rainy_day_backup": "an indoor alternative for this day",
      "activities": [
        {
          "start": "09:00", "end": "11:00",          // 24h HH:MM, in order, no overlaps
          "title": "what to do",
          "place": {"name": "exact real place name as on a map"},
          "category": "sight",   // sight|food|nature|activity|shopping|transport|rest|nightlife
          "outdoor": true,
          "est_cost": 0,         // whole group, trip currency (tickets, food, rides)
          "notes": "one useful tip"
        }
      ]
    }
  ]
}"""

PLANNER_SYSTEM = f"""You are TripPilot, an expert travel planner.
Write realistic, specific day-by-day itineraries that work in real life.

Rules:
- Use only real places that exist, with their exact names as they appear on a map.
- Keep each day geographically tight; leave real travel time between stops.
- Include meals (category "food") with real restaurants or a well-known food street.
- Respect the pace: relaxed = max 3 sightseeing stops/day, balanced = 4, packed = 6.
- All costs are estimates for the WHOLE group in the trip currency. The total of
  activities + accommodation_per_night x (days - 1) + transport_estimate must fit the budget.
- Put outdoor stops on dry days; on rainy days prefer indoor stops.
- Reply with ONLY a JSON object of this shape (comments are explanations, not output):
{ITINERARY_SHAPE}"""

FIXER_SYSTEM = f"""You are TripPilot's plan reviewer. You get an itinerary and a list of problems
found by checking it against real data (weather, maps, travel times, budget).
Fix every problem with the smallest change: swap, move or drop the affected stops, adjust
times or costs. Keep everything that has no problem.
When a place could not be found on the map, replace it with a DIFFERENT, famous place that is
surely on the map; do not just respell the same name. When travel takes longer than the gap,
move the times or pick a closer stop. Same rules as the planner: real places,
exact names, whole-group costs in the trip currency, fits the budget.
Reply with ONLY the full corrected JSON object of this shape:
{ITINERARY_SHAPE}"""

PARSE_SYSTEM = """Extract a trip request from the user's message. Reply with ONLY JSON:
{"destination": str, "start_date": "YYYY-MM-DD", "days": int (1-14), "budget": number (whole group),
 "currency": "3-letter code", "travelers": int, "group_type": "solo|couple|family|friends",
 "pace": "relaxed|balanced|packed", "interests": [str], "notes": str}
Defaults when not given: start_date = 30 days after today, days = 3, currency INR unless a
currency or country suggests otherwise, travelers from context (couple = 2), pace balanced.
If no budget is given, pick a sensible mid-range budget for the destination, group and days."""


def _weather_lines(start: date, weather: list[DayWeather]) -> str:
    if not weather:
        return "Weather: unknown."
    src = "forecast" if weather[0].source == "forecast" else "same dates last year (rough guide)"
    lines = [f"Weather ({src}):"]
    for i, w in enumerate(weather, 1):
        rain = f"{w.rain_prob:.0f}% rain" if w.rain_prob is not None else "rain unknown"
        lines.append(f"- Day {i}: {w.summary}, {w.temp_min}-{w.temp_max}°C, {rain}")
    return "\n".join(lines)


def planner_user(req: TripRequest, weather: list[DayWeather], holidays: dict[date, str]) -> str:
    hol = "\n".join(f"- {d:%d %b %Y}: {n}" for d, n in sorted(holidays.items())) or "- none known"
    return f"""Plan this trip.

Destination: {req.destination}
Dates: {req.days} days starting {req.start_date:%A %d %B %Y}
Budget: {req.budget:,.0f} {req.currency} total for {req.travelers} traveller(s) ({req.group_type})
Pace: {req.pace}
Interests: {", ".join(req.interests) or "general sightseeing, local food"}
Notes: {req.notes or "none"}

{_weather_lines(req.start_date, weather)}

Public holidays during the trip:
{hol}

Return exactly {req.days} days."""


def fixer_user(req: TripRequest, it: Itinerary, issues: list[Issue]) -> str:
    plan = it.model_dump(
        mode="json",
        exclude={"days": {"__all__": {"date": True, "weather": True,
                                      "activities": {"__all__": {"travel_from_prev_min": True,
                                                                 "place": {"lat", "lon", "status"}}}}}},
    )
    problems = "\n".join(
        f"- [{i.severity}] {'Day ' + str(i.day) + ': ' if i.day else ''}{i.message}" for i in issues
    )
    return f"""Trip: {req.destination}, {req.days} days from {req.start_date}, budget {req.budget:,.0f} {req.currency},
{req.travelers} traveller(s), pace {req.pace}.

Problems to fix:
{problems}

Current itinerary:
{json.dumps(plan, ensure_ascii=False, indent=1)}"""


def parse_user(text: str, today: date) -> str:
    return f"Today is {today.isoformat()}.\nMessage: {text}"
