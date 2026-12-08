"""Shared helpers for the fine-tuning pipeline."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.schemas import Itinerary

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
REQUESTS_FILE = ROOT / "requests.json"
RAW_FILE = DATA / "runs.jsonl"

# Fields the agent fills in after the model answers; the model never writes them.
_PLACE_KEEP = {"name"}
_ACTIVITY_DROP = {"travel_from_prev_min"}
_DAY_DROP = {"date", "weather"}


def model_output(it: Itinerary | dict[str, Any]) -> dict[str, Any]:
    """The itinerary as the planner model writes it (the shape in prompts.ITINERARY_SHAPE)."""
    d = it.model_dump(mode="json") if isinstance(it, Itinerary) else json.loads(json.dumps(it))
    for day in d.get("days", []):
        for k in _DAY_DROP:
            day.pop(k, None)
        for a in day.get("activities", []):
            for k in _ACTIVITY_DROP:
                a.pop(k, None)
            a["place"] = {k: v for k, v in a.get("place", {}).items() if k in _PLACE_KEEP}
    order = ["title", "summary", "accommodation_per_night", "transport_estimate", "tips", "days"]
    return {k: d[k] for k in order if k in d} | {k: v for k, v in d.items() if k not in order}


def to_text(obj: dict[str, Any]) -> str:
    """Compact, stable JSON text used as the assistant answer in training."""
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                continue  # a half-written last line from an interrupted run
    return rows


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
