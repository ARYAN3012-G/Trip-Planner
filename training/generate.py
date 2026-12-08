"""Run the full TripPilot agent (the "teacher") on many trip requests and save every run.

Each run keeps the exact draft prompt, the first draft and its check results, and the final
(fixed) plan and its check results. build_datasets.py turns these into SFT and DPO data.

Safe to stop and start: finished request ids are skipped. When the AI providers keep failing
(usually the free daily quota), it stops by itself; run it again later to continue.

Usage:
  python generate.py --limit 5                 # small pilot
  python generate.py                           # all train requests
  python generate.py --split test              # the held-out test requests
  python generate.py --workers 2 --pause 5     # two at a time, 5 s rest between runs
"""

from __future__ import annotations

import argparse
import json
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import UTC, datetime

from app.agent.checks import score
from app.agent.graph import AgentError, build_graph
from app.config import get_settings
from app.llm import LLM, LLMError
from app.schemas import TripRequest

from common import RAW_FILE, REQUESTS_FILE, model_output, read_jsonl

SCHEMA_VERSION = 1
STOP_AFTER_LLM_FAILURES = 3

_write_lock = threading.Lock()
_llm_failures = 0
_stop = threading.Event()


def run_one(item: dict, graph) -> dict:
    req = TripRequest(**item["request"])
    t0 = time.time()
    state = graph.invoke({"request": req, "steps": []})
    final, draft = state["itinerary"], state["first_draft"]
    places = [a.place for d in final.days for a in d.activities]
    found = sum(p.status == "found" for p in places)
    return {
        "v": SCHEMA_VERSION,
        "id": item["id"],
        "split": item["split"],
        "request": req.model_dump(mode="json"),
        "planner_prompt": state["planner_prompt"],
        "draft": model_output(draft),
        "draft_issues": [i.model_dump() for i in state["first_issues"]],
        "draft_score": score(state["first_issues"]),
        "draft_provider": state.get("draft_provider", ""),
        "final": model_output(final),
        "final_issues": [i.model_dump() for i in state["issues"]],
        "final_score": state["score"],
        "final_provider": state.get("provider", ""),
        "fix_rounds": state.get("fix_rounds", 0),
        "places_found": found,
        "places_total": len(places),
        "total_cost": final.total_cost(),
        "elapsed_s": round(time.time() - t0, 1),
        "created_at": datetime.now(UTC).isoformat(timespec="seconds"),
    }


def save(row: dict) -> None:
    with _write_lock:
        RAW_FILE.parent.mkdir(parents=True, exist_ok=True)
        with RAW_FILE.open("a", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def worker(item: dict, graph, pause: float) -> tuple[str, str]:
    global _llm_failures
    if _stop.is_set():
        return item["id"], "skipped"
    try:
        row = run_one(item, graph)
    except AgentError as e:
        save({"v": SCHEMA_VERSION, "id": item["id"], "split": item["split"], "error": str(e)})
        return item["id"], f"skipped: {e}"
    except LLMError as e:
        with _write_lock:
            _llm_failures += 1
            if _llm_failures >= STOP_AFTER_LLM_FAILURES:
                _stop.set()
        return item["id"], f"AI failed ({str(e)[:120]})"
    except Exception as e:  # keep going; the request is retried on the next run
        return item["id"], f"error {type(e).__name__}: {str(e)[:160]}"
    with _write_lock:
        _llm_failures = 0
    save(row)
    time.sleep(pause)
    return item["id"], (f"draft {row['draft_score']} -> final {row['final_score']} "
                        f"({row['fix_rounds']} fixes, {row['places_found']}/{row['places_total']} places, "
                        f"{row['elapsed_s']}s, {row['final_provider']})")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["train", "test"], default="train")
    ap.add_argument("--limit", type=int, default=0, help="at most this many new runs (0 = all)")
    ap.add_argument("--workers", type=int, default=2)
    ap.add_argument("--pause", type=float, default=5.0, help="seconds each worker rests after a run")
    ap.add_argument("--trace", action="store_true", help="also send traces to Langfuse (uses its quota)")
    a = ap.parse_args()

    s = get_settings()
    if not a.trace:
        s = s.model_copy(update={"langfuse_public_key": "", "langfuse_secret_key": ""})
    llm = LLM.from_settings(s)
    graph = build_graph(llm, s)

    done = {r["id"] for r in read_jsonl(RAW_FILE)}
    todo = [r for r in json.loads(REQUESTS_FILE.read_text(encoding="utf-8"))
            if r["split"] == a.split and r["id"] not in done]
    if a.limit:
        todo = todo[: a.limit]
    print(f"{len(done)} runs already saved; {len(todo)} {a.split} requests to plan "
          f"({a.workers} at a time). Ctrl+C stops safely.", flush=True)

    t0, finished = time.time(), 0
    try:
        with ThreadPoolExecutor(max_workers=a.workers) as pool:
            futures = [pool.submit(worker, item, graph, a.pause) for item in todo]
            for fut in as_completed(futures):
                rid, msg = fut.result()
                if msg == "skipped":
                    continue
                finished += 1
                rate = (time.time() - t0) / finished
                left = (len(todo) - finished) * rate / 60
                print(f"[{finished}/{len(todo)}] {rid}: {msg}  (~{left:.0f} min left)", flush=True)
    except KeyboardInterrupt:
        _stop.set()
        print("\nStopping after the runs in progress...", flush=True)
        return 130
    if _stop.is_set():
        print(f"\nStopped: the AI providers failed {STOP_AFTER_LLM_FAILURES} times in a row, which usually "
              "means today's free quota is used up. Run the same command later to continue.", flush=True)
        return 2
    print(f"\nDone. {len(read_jsonl(RAW_FILE))} runs in {RAW_FILE}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
