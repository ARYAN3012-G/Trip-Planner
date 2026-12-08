"""Turn the teacher runs (data/runs.jsonl) into fine-tuning files.

  data/sft_train.jsonl, data/sft_val.jsonl   chat examples: planner prompt -> a plan that passed the checks
  data/dpo_train.jsonl, data/dpo_val.jsonl   preference pairs: the fixed plan (chosen) over the first draft (rejected)
  data/eval_prompts.jsonl                    held-out test trips (unseen cities) for comparing models

Selection rules (tuned to keep only plans the checks trust):
  SFT  final score >= --min-score, no errors left, and most places found on the map
  DPO  the same quality bar for "chosen", and the fix raised the score by at least --min-gain

Usage:  python build_datasets.py [--min-score 85] [--min-gain 10] [--min-found 0.7]
"""

from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter
from typing import Any

from app.agent.prompts import PLANNER_SYSTEM

from common import DATA, RAW_FILE, read_jsonl, to_text, write_jsonl


def good(run: dict[str, Any], min_score: int, min_found: float) -> bool:
    if run.get("final_score", 0) < min_score:
        return False
    if any(i["severity"] == "error" for i in run.get("final_issues", [])):
        return False
    total = run.get("places_total", 0)
    return total > 0 and run.get("places_found", 0) / total >= min_found


def is_val(run_id: str, frac: float) -> bool:
    """Stable split by id, so adding runs never moves old ones between train and val."""
    return int(hashlib.sha1(run_id.encode()).hexdigest(), 16) % 1000 < frac * 1000


def prompt_messages(run: dict[str, Any]) -> list[dict[str, str]]:
    return [{"role": "system", "content": PLANNER_SYSTEM}, {"role": "user", "content": run["planner_prompt"]}]


def sft_example(run: dict[str, Any]) -> dict[str, Any]:
    return {"id": run["id"], "messages": prompt_messages(run) + [
        {"role": "assistant", "content": to_text(run["final"])}]}


def dpo_example(run: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": run["id"],
        "prompt": prompt_messages(run),
        "chosen": [{"role": "assistant", "content": to_text(run["final"])}],
        "rejected": [{"role": "assistant", "content": to_text(run["draft"])}],
        "score_chosen": run["final_score"],
        "score_rejected": run["draft_score"],
    }


def build(runs: list[dict[str, Any]], min_score: int = 85, min_gain: int = 10, min_found: float = 0.7,
          val_frac: float = 0.06) -> tuple[dict[str, list[dict[str, Any]]], dict[str, Any]]:
    # Keep the latest run per id; drop failed ones (no plan).
    latest: dict[str, dict[str, Any]] = {}
    for r in runs:
        latest[r["id"]] = r
    ok = [r for r in latest.values() if "final" in r]
    train = [r for r in ok if r["split"] == "train"]
    test = [r for r in ok if r["split"] == "test"]

    out: dict[str, list[dict[str, Any]]] = {k: [] for k in ("sft_train", "sft_val", "dpo_train", "dpo_val")}
    reasons: Counter[str] = Counter()
    for r in train:
        part = "val" if is_val(r["id"], val_frac) else "train"
        if not good(r, min_score, min_found):
            reasons["below quality bar"] += 1
            continue
        out[f"sft_{part}"].append(sft_example(r))
        if r["fix_rounds"] > 0 and r["final_score"] - r["draft_score"] >= min_gain and r["final"] != r["draft"]:
            out[f"dpo_{part}"].append(dpo_example(r))
    out["eval_prompts"] = [
        {"id": r["id"], "request": r["request"], "messages": prompt_messages(r),
         "teacher_score": r["final_score"], "teacher_draft_score": r["draft_score"]}
        for r in sorted(test, key=lambda r: r["id"])
    ]

    stats = {
        "runs": len(latest),
        "failed_runs": len(latest) - len(ok),
        "train_runs": len(train),
        "test_runs": len(test),
        "skipped": dict(reasons),
        **{k: len(v) for k, v in out.items()},
        "avg_draft_score": round(sum(r["draft_score"] for r in train) / len(train), 1) if train else None,
        "avg_final_score": round(sum(r["final_score"] for r in train) / len(train), 1) if train else None,
        "providers": dict(Counter(r.get("final_provider", "?") for r in ok)),
    }
    return out, stats


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--min-score", type=int, default=85)
    ap.add_argument("--min-gain", type=int, default=10)
    ap.add_argument("--min-found", type=float, default=0.7)
    a = ap.parse_args()
    out, stats = build(read_jsonl(RAW_FILE), a.min_score, a.min_gain, a.min_found)
    for name, rows in out.items():
        write_jsonl(DATA / f"{name}.jsonl", rows)
    (DATA / "stats.json").write_text(json.dumps(stats, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
