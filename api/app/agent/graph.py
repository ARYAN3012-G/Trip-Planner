"""The TripPilot agent: research -> draft -> enrich -> check -> (fix -> enrich -> check)* -> finalize."""

from __future__ import annotations

import operator
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from typing import Annotated, Any, TypedDict

from langgraph.graph import END, START, StateGraph

from .. import tracing
from ..config import Settings, get_settings
from ..llm import LLM, LLMError
from ..schemas import DayWeather, Issue, Itinerary, PlanResult, Step, TripRequest
from ..tools import geo, routing
from ..tools import holidays as hol
from ..tools import weather as wx
from . import prompts
from .checks import is_blocking, run_checks, score


class AgentError(RuntimeError):
    """A problem worth showing the user (e.g. destination not found)."""


class State(TypedDict, total=False):
    request: TripRequest
    center: tuple[float, float]
    country_code: str | None
    weather: list[DayWeather]
    holidays: dict[date, str]
    itinerary: Itinerary
    issues: list[Issue]
    first_draft: Itinerary
    first_issues: list[Issue]
    best_itinerary: Itinerary  # best-scoring version so far: a fix round can make things worse
    best_issues: list[Issue]
    planner_prompt: str  # the exact draft prompt, kept for fine-tuning data
    draft_provider: str
    fix_rounds: int
    provider: str
    score: int
    steps: Annotated[list[Step], operator.add]


def _step(node: str, message: str) -> list[Step]:
    return [Step(node=node, message=message)]


def build_graph(llm: LLM, settings: Settings | None = None):
    s = settings or get_settings()

    def research(state: State) -> dict[str, Any]:
        req = state["request"]
        try:
            place = geo.geocode(req.destination)
        except geo.GeoServiceError as e:
            raise AgentError("The map service is not responding right now. Please try again in a minute.") from e
        if not place:
            raise AgentError(f"Could not find '{req.destination}' on the map. Try a city or region name.")
        center = (place.lat, place.lon)
        steps = _step("research", f"Found {req.destination} ({place.kind or 'place'}, {place.country_code or '?'})")
        try:
            weather = wx.daily_weather(place.lat, place.lon, req.start_date, req.days)
            src = "forecast" if weather and weather[0].source == "forecast" else "last year's weather for these dates"
            wet = sum(1 for w in weather if (w.rain_prob or 0) >= 60)
            steps += _step("research", f"Checked weather ({src}): {wet} of {len(weather)} days look rainy")
        except Exception as e:
            weather = []
            steps += _step("research", f"Weather unavailable ({type(e).__name__}); planning without it")
        end = req.start_date + timedelta(days=req.days - 1)
        holidays = hol.holidays_between(place.country_code, req.start_date, end)
        if holidays:
            steps += _step("research", "Public holidays on your dates: " + ", ".join(holidays.values()))
        return {"center": center, "country_code": place.country_code, "weather": weather,
                "holidays": holidays, "fix_rounds": 0, "steps": steps}

    def draft(state: State) -> dict[str, Any]:
        req = state["request"]
        user = prompts.planner_user(req, state.get("weather", []), state.get("holidays", {}))
        it, provider = llm.json(prompts.PLANNER_SYSTEM, user, Itinerary)
        n = sum(len(d.activities) for d in it.days)
        return {"itinerary": it, "provider": provider, "planner_prompt": user, "draft_provider": provider,
                "steps": _step("draft", f"Drafted '{it.title}': {len(it.days)} days, {n} stops ({provider})")}

    def enrich(state: State) -> dict[str, Any]:
        req, it = state["request"], state["itinerary"].model_copy(deep=True)
        center, weather = state["center"], state.get("weather", [])

        acts = [a for d in it.days for a in d.activities]
        names = sorted({a.place.name for a in acts if a.place.name})
        def lookup(name: str) -> tuple[str, geo.GeoResult | None]:
            try:
                g = geo.find_place(name, req.destination, center, s.place_radius_km)
            except geo.GeoServiceError:
                return "unchecked", None
            return ("found", g) if g else ("not_found", None)

        with ThreadPoolExecutor(max_workers=3) as pool:
            found = dict(zip(names, pool.map(lookup, names)))
        for a in acts:  # never trust model-written coordinates
            status, g = found.get(a.place.name, ("unchecked", None))
            a.place.status = status
            a.place.lat, a.place.lon = (g.lat, g.lon) if g else (None, None)

        for i, d in enumerate(it.days):
            d.date = req.start_date + timedelta(days=i)
            d.weather = weather[i] if i < len(weather) else None
            for a in d.activities:
                a.travel_from_prev_min = None
            located = [(idx, a) for idx, a in enumerate(d.activities) if a.place.lat is not None]
            legs = routing.leg_minutes([(a.place.lat, a.place.lon) for _, a in located])
            # Time each located stop from the previous located one (unlocated stops in between,
            # usually small eateries, are assumed to be on the way).
            for (_, cur), mins in zip(located[1:], legs):
                cur.travel_from_prev_min = mins

        ok = sum(1 for st, _ in found.values() if st == "found")
        unchecked = sum(1 for st, _ in found.values() if st == "unchecked")
        msg = f"Located {ok} of {len(names)} places on the map and timed the routes"
        if unchecked:
            msg += f" ({unchecked} not checked: map service busy)"
        return {"itinerary": it, "steps": _step("enrich", msg)}

    def check(state: State) -> dict[str, Any]:
        issues = run_checks(state["itinerary"], state["request"], state.get("holidays", {}))
        blocking = [i for i in issues if is_blocking(i)]
        update: dict[str, Any] = {"issues": issues}
        if "first_draft" not in state:
            update["first_draft"], update["first_issues"] = state["itinerary"], issues
        if "best_issues" not in state or score(issues) >= score(state["best_issues"]):
            update["best_itinerary"], update["best_issues"] = state["itinerary"], issues
        if blocking:
            kinds = ", ".join(sorted({i.kind.replace("_", " ") for i in blocking}))
            msg = f"Found {len(blocking)} problem(s): {kinds}"
        else:
            msg = "All checks passed"
        update["steps"] = _step("check", msg)
        return update

    def fix(state: State) -> dict[str, Any]:
        req = state["request"]
        blocking = [i for i in state["issues"] if is_blocking(i)]
        rounds = state.get("fix_rounds", 0) + 1
        try:
            it, provider = llm.json(prompts.FIXER_SYSTEM, prompts.fixer_user(req, state["itinerary"], blocking), Itinerary)
        except LLMError:
            # Keep the plan we have and stop fixing; the remaining issues are shown to the user.
            return {"fix_rounds": s.max_fix_rounds, "steps": _step(
                "fix", f"AI models are busy, so {len(blocking)} problem(s) stay flagged on the plan")}
        return {"itinerary": it, "provider": provider, "fix_rounds": rounds,
                "steps": _step("fix", f"Fixing {len(blocking)} problem(s), round {rounds}")}

    def finalize(state: State) -> dict[str, Any]:
        it, issues = state["itinerary"], state["issues"]
        update: dict[str, Any] = {}
        best = state.get("best_issues")
        if best is not None and score(best) > score(issues):
            it, issues = state["best_itinerary"], best
            update = {"itinerary": it, "issues": issues}
        sc = score(issues)
        return {**update, "score": sc, "steps": _step(
            "finalize", f"Plan ready: quality {sc}/100, est. {it.total_cost():,.0f} {state['request'].currency}")}

    def route_after_check(state: State) -> str:
        if any(is_blocking(i) for i in state["issues"]) and state.get("fix_rounds", 0) < s.max_fix_rounds:
            return "fix"
        return "finalize"

    g = StateGraph(State)
    for name, fn in [("research", research), ("draft", draft), ("enrich", enrich),
                     ("check", check), ("fix", fix), ("finalize", finalize)]:
        g.add_node(name, fn)
    g.add_edge(START, "research")
    g.add_edge("research", "draft")
    g.add_edge("draft", "enrich")
    g.add_edge("enrich", "check")
    g.add_conditional_edges("check", route_after_check, {"fix": "fix", "finalize": "finalize"})
    g.add_edge("fix", "enrich")
    g.add_edge("finalize", END)
    return g.compile()


def to_result(state: State) -> PlanResult:
    it = state["itinerary"]
    return PlanResult(
        request=state["request"], itinerary=it, issues=state["issues"], score=state["score"],
        total_cost=it.total_cost(), fix_rounds=state.get("fix_rounds", 0),
        provider=state.get("provider", ""), steps=state.get("steps", []),
        first_draft=state.get("first_draft"), first_issues=state.get("first_issues", []),
    )


def plan_trip(
    req: TripRequest,
    llm: LLM,
    settings: Settings | None = None,
    on_step: Callable[[Step], None] | None = None,
) -> PlanResult:
    """Run the agent once. `on_step` gets each progress step as it happens.

    Traced in Langfuse (one trace per plan) when keys are set.
    """
    s = settings or get_settings()
    graph = build_graph(llm, s)
    config = {"callbacks": tracing.langgraph_callbacks(s), "run_name": "trip-plan"}
    with tracing.observation(s, "plan_trip", as_type="agent", input=req.model_dump(mode="json"),
                             metadata={"destination": req.destination, "days": req.days}) as root:
        final: State | None = None
        for mode, chunk in graph.stream({"request": req, "steps": []}, config=config,
                                        stream_mode=["updates", "values"]):
            if mode == "updates":
                for update in chunk.values():
                    for st in (update or {}).get("steps", []):
                        if on_step:
                            on_step(st)
            else:
                final = chunk
        assert final is not None
        res = to_result(final)
        tracing.safe_update(root, output={
            "title": res.itinerary.title, "score": res.score, "total_cost": res.total_cost,
            "fix_rounds": res.fix_rounds, "provider": res.provider,
            "issues": [i.model_dump() for i in res.issues],
            "first_issues": [i.model_dump() for i in res.first_issues],
        })
    tracing.flush(s)
    return res
