"""Rule checks on an enriched itinerary. Pure functions: no network, no LLM."""

from __future__ import annotations

import re
from datetime import date

from ..schemas import SIGHTSEEING, Issue, Itinerary, TripRequest

RAIN_THRESHOLD = 60  # % chance
PACE_LIMIT = {"relaxed": 3, "balanced": 4, "packed": 6}
PACE_MIN = {"relaxed": 1, "balanced": 2, "packed": 3}
TRAVEL_SLACK_MIN = 15
LONG_LEG_MIN = 120
_TIME = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def to_minutes(hhmm: str) -> int | None:
    m = _TIME.match(hhmm.strip())
    return int(m.group(1)) * 60 + int(m.group(2)) if m else None


def check_budget(it: Itinerary, req: TripRequest) -> list[Issue]:
    total = it.total_cost()
    if total > req.budget:
        over = total - req.budget
        return [Issue(
            kind="budget", severity="error",
            message=(
                f"Estimated total {total:,.0f} {req.currency} is {over:,.0f} over the budget of "
                f"{req.budget:,.0f} (activities {it.activities_cost():,.0f}, stay "
                f"{it.accommodation_per_night:,.0f} x {it.nights()} nights, transport "
                f"{it.transport_estimate:,.0f})."
            ),
        )]
    return []


def check_days(it: Itinerary, req: TripRequest) -> list[Issue]:
    if len(it.days) != req.days:
        return [Issue(kind="timing", severity="error",
                      message=f"Plan has {len(it.days)} days but the trip is {req.days} days.")]
    return []


def check_timing(it: Itinerary) -> list[Issue]:
    issues: list[Issue] = []
    for d in it.days:
        prev_end: int | None = None
        for a in d.activities:
            s, e = to_minutes(a.start), to_minutes(a.end)
            if s is None or e is None:
                issues.append(Issue(kind="timing", severity="error", day=d.day,
                                    message=f"'{a.title}' has an invalid time ({a.start}-{a.end}); use HH:MM."))
                continue
            if e <= s:
                issues.append(Issue(kind="timing", severity="error", day=d.day,
                                    message=f"'{a.title}' ends ({a.end}) before it starts ({a.start})."))
            if prev_end is not None and s < prev_end:
                issues.append(Issue(kind="timing", severity="error", day=d.day,
                                    message=f"'{a.title}' starts at {a.start}, before the previous stop ends."))
            prev_end = max(prev_end or 0, e)
    return issues


def check_weather(it: Itinerary) -> list[Issue]:
    issues: list[Issue] = []
    for d in it.days:
        w = d.weather
        if not w or w.rain_prob is None or w.rain_prob < RAIN_THRESHOLD:
            continue
        outdoor = [a.title for a in d.activities if a.outdoor]
        if outdoor:
            label = "forecast" if w.source == "forecast" else "rain on these dates last year"
            issues.append(Issue(
                kind="weather", severity="warning", day=d.day,
                message=(f"{w.rain_prob:.0f}% chance of rain ({label}, {w.summary or 'wet'}) but outdoor "
                         f"stops are planned: {', '.join(outdoor)}. Move them or swap for indoor options."),
            ))
    return issues


def check_pace(it: Itinerary, req: TripRequest) -> list[Issue]:
    limit, minimum = PACE_LIMIT[req.pace], PACE_MIN[req.pace]
    issues = []
    for d in it.days:
        n = sum(1 for a in d.activities if a.category in SIGHTSEEING)
        if n > limit:
            issues.append(Issue(kind="pace", severity="warning", day=d.day,
                                message=f"{n} sightseeing stops is too many for a {req.pace} pace (max {limit})."))
        elif n < minimum:
            issues.append(Issue(kind="pace", severity="warning", day=d.day,
                                message=(f"Day {d.day} is nearly empty: {n} sightseeing stop(s) for a {req.pace} "
                                         f"pace (aim for at least {minimum}), plus meals.")))
    return issues


def check_places(it: Itinerary) -> list[Issue]:
    """Sights missing from the map may be made up (warning). Small eateries are often just not
    on OpenStreetMap, so a missing restaurant is only a note (info)."""
    issues = []
    for d in it.days:
        for a in d.activities:
            if a.category in ("transport", "rest") or a.place.status != "not_found":
                continue
            if a.category == "food":
                issues.append(Issue(kind="place_not_found", severity="info", day=d.day,
                                    message=f"'{a.place.name}' is not on the map; check it exists before you go."))
            else:
                issues.append(Issue(kind="place_not_found", severity="warning", day=d.day,
                                    message=(f"Could not find '{a.place.name}' near the destination; it may not exist. "
                                             "Replace it with a different, well-known place.")))
    return issues


def check_travel(it: Itinerary) -> list[Issue]:
    issues = []
    for d in it.days:
        for prev, cur in zip(d.activities, d.activities[1:]):
            t = cur.travel_from_prev_min
            pe, cs = to_minutes(prev.end), to_minutes(cur.start)
            if t is None or pe is None or cs is None:
                continue
            gap = cs - pe
            if t > gap + TRAVEL_SLACK_MIN:
                issues.append(Issue(kind="travel_time", severity="warning", day=d.day,
                                    message=(f"'{prev.title}' -> '{cur.title}' takes about {t} min but only "
                                             f"{max(gap, 0)} min is planned between them.")))
            elif t > LONG_LEG_MIN:
                issues.append(Issue(kind="travel_time", severity="warning", day=d.day,
                                    message=f"'{prev.title}' -> '{cur.title}' is a long {t} min trip; regroup nearby stops."))
    return issues


def check_holidays(it: Itinerary, holidays: dict[date, str]) -> list[Issue]:
    return [
        Issue(kind="holiday", severity="info", day=d.day,
              message=f"{d.date:%d %b} is a public holiday ({holidays[d.date]}): expect crowds or closures.")
        for d in it.days if d.date in holidays
    ]


def run_checks(it: Itinerary, req: TripRequest, holidays: dict[date, str] | None = None) -> list[Issue]:
    return [
        *check_days(it, req),
        *check_budget(it, req),
        *check_timing(it),
        *check_weather(it),
        *check_pace(it, req),
        *check_places(it),
        *check_travel(it),
        *check_holidays(it, holidays or {}),
    ]


def is_blocking(issue: Issue) -> bool:
    return issue.severity in ("error", "warning")


def score(issues: list[Issue]) -> int:
    errors = sum(i.severity == "error" for i in issues)
    warnings = sum(i.severity == "warning" for i in issues)
    return max(0, 100 - 15 * errors - 5 * warnings)
