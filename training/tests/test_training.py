import json
import random

from app.schemas import Itinerary

import make_requests as reqs
from build_datasets import build, is_val
from common import model_output, to_text

PLAN = {
    "title": "T", "summary": "S", "accommodation_per_night": 1000, "transport_estimate": 500, "tips": ["x"],
    "days": [{
        "day": 1, "date": "2027-01-01", "theme": "a", "rainy_day_backup": "museum",
        "weather": {"temp_max": 30, "temp_min": 20, "rain_prob": 10, "summary": "sunny", "source": "forecast"},
        "activities": [{
            "start": "09:00", "end": "10:00", "title": "Fort", "category": "sight", "outdoor": True,
            "est_cost": 200, "notes": "", "travel_from_prev_min": 12,
            "place": {"name": "Amber Fort", "lat": 26.98, "lon": 75.85, "status": "found"},
        }],
    }],
}


def test_model_output_drops_agent_fields():
    out = model_output(Itinerary(**PLAN))
    day, act = out["days"][0], out["days"][0]["activities"][0]
    assert "date" not in day and "weather" not in day
    assert "travel_from_prev_min" not in act
    assert act["place"] == {"name": "Amber Fort"}
    assert list(out)[:2] == ["title", "summary"]
    Itinerary(**out)  # still a valid itinerary


def test_to_text_is_compact_and_keeps_unicode():
    assert to_text({"a": "₹ café"}) == '{"a":"₹ café"}'


def run(rid, draft_score, final_score, fixes=1, found=9, total=10, errors=False, split="train"):
    draft = model_output(Itinerary(**PLAN))
    final = json.loads(json.dumps(draft))
    if fixes:
        final["title"] = "Fixed"
    return {"id": rid, "split": split, "request": {"destination": "X"}, "planner_prompt": "plan it",
            "draft": draft, "final": final, "draft_score": draft_score, "final_score": final_score,
            "fix_rounds": fixes, "places_found": found, "places_total": total,
            "final_issues": [{"severity": "error", "kind": "budget", "day": None, "message": "m"}] if errors else [],
            "final_provider": "gemini"}


def test_build_selects_sft_and_dpo():
    runs = [
        run("train-1", 70, 100),                  # SFT + DPO
        run("train-2", 100, 100, fixes=0),        # SFT only (no fix)
        run("train-3", 95, 100),                  # SFT only (gain too small)
        run("train-4", 60, 80),                   # below bar
        run("train-5", 60, 90, errors=True),      # error left
        run("train-6", 60, 95, found=3),          # too few places found
        {"id": "train-7", "split": "train", "error": "not found"},
        run("test-1", 70, 95, split="test"),
    ]
    out, stats = build(runs, val_frac=0)
    assert [e["id"] for e in out["sft_train"]] == ["train-1", "train-2", "train-3"]
    assert [e["id"] for e in out["dpo_train"]] == ["train-1"]
    assert stats["failed_runs"] == 1 and stats["skipped"]["below quality bar"] == 3
    assert out["eval_prompts"][0]["id"] == "test-1"
    sft = out["sft_train"][0]["messages"]
    assert [m["role"] for m in sft] == ["system", "user", "assistant"]
    assert json.loads(sft[2]["content"])["title"] == "Fixed"
    dpo = out["dpo_train"][0]
    assert json.loads(dpo["chosen"][0]["content"])["title"] == "Fixed"
    assert json.loads(dpo["rejected"][0]["content"])["title"] == "T"


def test_latest_run_wins_and_val_split_is_stable():
    out, _ = build([run("train-1", 50, 60), run("train-1", 70, 100)], val_frac=0)
    assert len(out["sft_train"]) == 1
    assert is_val("train-0042", 0.5) == is_val("train-0042", 0.5)
    assert sum(is_val(f"train-{i:04d}", 0.06) for i in range(1000)) in range(30, 90)


def test_requests_are_deterministic_and_disjoint():
    a = reqs.make("train", 20, random.Random(1))
    b = reqs.make("train", 20, random.Random(1))
    assert a == b
    train = {d for d, _, _ in reqs.TRAIN_DESTINATIONS}
    test = {d for d, _, _ in reqs.TEST_DESTINATIONS}
    assert not train & test
