"""The whole agent loop with a fake LLM and fake tools: no network, no keys."""

import json
from datetime import date

import pytest

from app.agent import graph as g
from app.agent.graph import AgentError, plan_trip
from app.config import Settings
from app.llm import LLM
from app.schemas import DayWeather, TripRequest
from app.tools.geo import GeoResult

REQ = TripRequest(destination="Kochi", start_date=date(2027, 1, 10), days=2, budget=20000, pace="relaxed")


def plan_json(beach_day: int, cost: int) -> str:
    def day(n):
        outdoor = n == beach_day
        return {"day": n, "theme": "t", "activities": [
            {"start": "09:00", "end": "11:00", "title": "Beach" if outdoor else "Museum",
             "place": {"name": "Beach" if outdoor else "Museum"}, "category": "sight",
             "outdoor": outdoor, "est_cost": cost},
            {"start": "12:00", "end": "13:00", "title": "Lunch", "place": {"name": "Cafe"},
             "category": "food", "outdoor": False, "est_cost": 500},
        ]}
    return json.dumps({"title": "Kochi", "days": [day(1), day(2)],
                       "accommodation_per_night": 3000, "transport_estimate": 1000})


@pytest.fixture
def fake_tools(monkeypatch):
    monkeypatch.setattr(g.geo, "geocode", lambda q, near=None: GeoResult("Kochi", 9.93, 76.26, "IN", "city"))
    monkeypatch.setattr(g.geo, "find_place", lambda n, d, c, r: GeoResult(n, 9.95, 76.25, "IN", "poi"))
    # Day 1 rainy, day 2 dry.
    monkeypatch.setattr(g.wx, "daily_weather", lambda lat, lon, s, n: [
        DayWeather(rain_prob=90, summary="Rain"), DayWeather(rain_prob=5, summary="Clear")])
    monkeypatch.setattr(g.hol, "holidays_between", lambda cc, s, e: {})
    monkeypatch.setattr(g.routing, "leg_minutes", lambda pts: [20] * (len(pts) - 1))


def test_rain_problem_is_found_then_fixed(fake_tools):
    replies = iter([plan_json(beach_day=1, cost=1000),   # draft: beach on the rainy day
                    plan_json(beach_day=2, cost=1000)])  # fix: beach moved to the dry day
    llm = LLM([("fake", lambda s, u: next(replies))])

    res = plan_trip(REQ, llm, Settings(_env_file=None))

    assert [i.kind for i in res.first_issues] == ["weather"]
    assert res.issues == [] and res.score == 100 and res.fix_rounds == 1
    assert res.itinerary.days[1].activities[0].title == "Beach"
    assert res.itinerary.days[0].date == date(2027, 1, 10)
    assert res.itinerary.days[0].activities[1].travel_from_prev_min == 20
    assert [s.node for s in res.steps] == [
        "research", "research", "draft", "enrich", "check", "fix", "enrich", "check", "finalize"]


def test_stops_after_max_fix_rounds(fake_tools):
    llm = LLM([("fake", lambda s, u: plan_json(beach_day=1, cost=1000))])  # never fixes it
    res = plan_trip(REQ, llm, Settings(_env_file=None, max_fix_rounds=2))
    assert res.fix_rounds == 2 and res.score == 95 and res.issues[0].kind == "weather"


def test_unknown_destination(monkeypatch):
    monkeypatch.setattr(g.geo, "geocode", lambda q, near=None: None)
    with pytest.raises(AgentError):
        plan_trip(REQ, LLM([("fake", lambda s, u: "{}")]), Settings(_env_file=None))


def test_failed_fix_keeps_the_plan(fake_tools):
    replies = iter([plan_json(beach_day=1, cost=1000)])

    def llm_fn(s, u):
        try:
            return next(replies)
        except StopIteration:
            raise RuntimeError("404 everything is down") from None

    res = plan_trip(REQ, LLM([("fake", llm_fn)], retry_delays=()), Settings(_env_file=None))
    assert res.itinerary.title == "Kochi" and res.issues[0].kind == "weather"
    assert any("busy" in s.message for s in res.steps)


def test_map_outage_marks_places_unchecked(fake_tools, monkeypatch):
    def down(*a, **k):
        raise g.geo.GeoServiceError("down")

    monkeypatch.setattr(g.geo, "find_place", down)
    llm = LLM([("fake", lambda s, u: plan_json(beach_day=2, cost=1000))])
    res = plan_trip(REQ, llm, Settings(_env_file=None))
    assert {a.place.status for d in res.itinerary.days for a in d.activities} == {"unchecked"}
    assert res.issues == [] and res.fix_rounds == 0
    assert any("not checked" in s.message for s in res.steps)


def test_keeps_the_better_plan_when_a_fix_makes_it_worse(fake_tools):
    replies = iter([plan_json(beach_day=1, cost=1000)]          # draft: one rain warning (95)
                   + [plan_json(beach_day=1, cost=20000)] * 2)  # "fixes" blow the budget (80)
    llm = LLM([("fake", lambda s, u: next(replies))])
    res = plan_trip(REQ, llm, Settings(_env_file=None, max_fix_rounds=2))
    assert res.fix_rounds == 2
    assert res.score == 95 and [i.kind for i in res.issues] == ["weather"]
    assert res.itinerary.days[0].activities[0].est_cost == 1000
    assert res.itinerary.days[0].date == date(2027, 1, 10)  # the kept plan is the enriched one
