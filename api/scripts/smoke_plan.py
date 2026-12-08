"""Plan one real trip end to end (real AI + real data) and print what happened.

Usage (from api/):  .venv/Scripts/python -m scripts.smoke_plan "Kochi" 3 30000
"""

from __future__ import annotations

import sys
import time
from datetime import date, timedelta
from pathlib import Path

from app.agent import plan_trip
from app.config import get_settings
from app.llm import LLM
from app.schemas import TripRequest


def main() -> None:
    dest = sys.argv[1] if len(sys.argv) > 1 else "Kochi, Kerala"
    days = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    budget = float(sys.argv[3]) if len(sys.argv) > 3 else 30000
    req = TripRequest(destination=dest, start_date=date.today() + timedelta(days=7), days=days,
                      budget=budget, travelers=2, group_type="friends", pace="balanced",
                      interests=["food", "history", "beaches"])
    s = get_settings()
    t0 = time.time()
    res = plan_trip(req, LLM.from_settings(s), s, on_step=lambda st: print(
        f"  [{time.time() - t0:5.1f}s] {st.node:9} {st.message}", flush=True))

    print(f"\n{res.itinerary.title}  |  score {res.score}/100  |  {res.total_cost:,.0f} {req.currency}"
          f" of {req.budget:,.0f}  |  fix rounds {res.fix_rounds}  |  {res.provider}")
    for d in res.itinerary.days:
        w = d.weather
        wtxt = f"{w.summary}, {w.rain_prob:.0f}% rain" if w and w.rain_prob is not None else "no weather"
        print(f"\nDay {d.day} {d.date:%a %d %b} - {d.theme} ({wtxt})")
        for a in d.activities:
            loc = "" if a.place.lat is not None else "  [NOT FOUND]"
            tr = f"  (+{a.travel_from_prev_min} min)" if a.travel_from_prev_min is not None else ""
            print(f"  {a.start}-{a.end}  {a.title} @ {a.place.name}{loc}{tr}  {a.est_cost:,.0f}")
    if res.first_issues:
        print("\nProblems in the first draft:")
        for i in res.first_issues:
            print(f"  - [{i.severity}] {i.kind}: {i.message}")
    if res.issues:
        print("\nRemaining:")
        for i in res.issues:
            print(f"  - [{i.severity}] {i.kind}: {i.message}")

    out = Path(__file__).resolve().parents[1] / ".cache" / "last_plan.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(res.model_dump_json(indent=2), encoding="utf-8")
    print(f"\nFull result: {out}  ({time.time() - t0:.0f}s)")


if __name__ == "__main__":
    main()
