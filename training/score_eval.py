"""Score model outputs on the held-out test trips with TripPilot's own checks.

Each answer is checked exactly like a first draft in the app: places looked up on the map,
routes timed, weather and budget checked, with fixing turned off. Runs in the API venv.

Usage:  python score_eval.py outputs/eval_base.jsonl outputs/eval_sft.jsonl ...
        (each file comes from generate_eval.py; prints a comparison table and writes *.scored.jsonl)
"""

from __future__ import annotations

import json
import statistics
import sys
from collections import Counter
from pathlib import Path

from app.agent.graph import AgentError, plan_trip
from app.config import get_settings
from app.llm import LLM, LLMError
from app.schemas import TripRequest

from common import DATA, read_jsonl, write_jsonl


def score_answer(request: dict, answer: str, settings) -> dict:
    llm = LLM([("candidate", lambda system, user: answer)], retry_delays=())
    try:
        res = plan_trip(TripRequest(**request), llm, settings)
    except LLMError:
        return {"valid": False, "score": 0, "issues": ["answer is not a valid itinerary JSON"]}
    except AgentError as e:
        return {"valid": None, "score": None, "issues": [str(e)]}
    places = [a.place for d in res.itinerary.days for a in d.activities]
    found = sum(p.status == "found" for p in places)
    return {
        "valid": True,
        "score": res.score,
        "issues": [f"{i.severity}:{i.kind}" for i in res.issues],
        "places_found": found,
        "places_total": len(places),
        "in_budget": not any(i.kind == "budget" and i.severity == "error" for i in res.issues),
    }


def summarize(name: str, rows: list[dict]) -> dict:
    rated = [r for r in rows if r["valid"] is not None]
    valid = [r for r in rated if r["valid"]]
    kinds = Counter(k.split(":", 1)[1] for r in valid for k in r["issues"])
    places = sum(r["places_total"] for r in valid)
    return {
        "model": name,
        "trips": len(rated),
        "valid_json_%": round(100 * len(valid) / len(rated), 1) if rated else 0,
        "avg_score": round(statistics.mean(r["score"] for r in rated), 1) if rated else 0,
        "score>=85_%": round(100 * sum(r["score"] >= 85 for r in rated) / len(rated), 1) if rated else 0,
        "in_budget_%": round(100 * sum(r.get("in_budget", False) for r in rated) / len(rated), 1) if rated else 0,
        "places_found_%": round(100 * sum(r["places_found"] for r in valid) / places, 1) if places else 0,
        "top_issues": dict(kinds.most_common(4)),
    }


def main() -> int:
    files = [Path(p) for p in sys.argv[1:]]
    if not files:
        print(__doc__)
        return 1
    # Fixing off, tracing off: score the answer as written.
    s = get_settings().model_copy(update={"max_fix_rounds": 0, "langfuse_public_key": "", "langfuse_secret_key": ""})
    summaries = []
    teacher = read_jsonl(DATA / "eval_prompts.jsonl")
    if teacher:
        drafts = [t["teacher_draft_score"] for t in teacher]
        summaries.append({"model": "teacher draft (big model, no fixes)", "trips": len(drafts),
                          "avg_score": round(statistics.mean(drafts), 1),
                          "score>=85_%": round(100 * sum(d >= 85 for d in drafts) / len(drafts), 1)})
    for f in files:
        rows = read_jsonl(f)
        out = []
        for i, r in enumerate(rows, 1):
            scored = {**r, **score_answer(r["request"], r["answer"], s)}
            out.append(scored)
            print(f"  {f.stem} [{i}/{len(rows)}] {r['id']}: score {scored['score']}", flush=True)
        write_jsonl(f.with_suffix(".scored.jsonl"), out)
        summaries.append(summarize(f.stem, out))
    print("\n" + json.dumps(summaries, indent=2, ensure_ascii=False))
    (files[0].parent / "eval_summary.json").write_text(json.dumps(summaries, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
