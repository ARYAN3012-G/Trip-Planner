"""TripPilot HTTP API.

Run:  .venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""

from __future__ import annotations

import json
import logging
import queue
import threading
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from functools import lru_cache

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .agent import AgentError, plan_trip, prompts
from .config import get_settings
from .llm import LLM, LLMError
from .schemas import PlanResult, TripRequest
from .tools import media

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("trippilot")

settings = get_settings()
app = FastAPI(title="TripPilot API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache
def get_llm() -> LLM:
    return LLM.from_settings(settings)


class ParseIn(BaseModel):
    text: str = Field(min_length=3, max_length=2000)


class PlaceRef(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    lat: float | None = None
    lon: float | None = None


class PlacesIn(BaseModel):
    destination: str = Field(min_length=2, max_length=120)
    places: list[PlaceRef] = Field(max_length=60)


@app.get("/health")
def health() -> dict:
    try:
        chain = [name for name, _ in get_llm().providers]
    except LLMError:
        chain = []
    return {"status": "ok" if chain else "no AI model configured", "models": chain}


@app.post("/api/parse", response_model=TripRequest)
def parse(body: ParseIn) -> TripRequest:
    """Free text ("5 days in Kerala, 40k, 2 friends") -> structured TripRequest."""
    try:
        req, _ = get_llm().json(prompts.PARSE_SYSTEM, prompts.parse_user(body.text, date.today()), TripRequest)
    except LLMError as e:
        raise HTTPException(503, str(e)) from e
    return req


@app.post("/api/plan", response_model=PlanResult)
def plan(req: TripRequest) -> PlanResult:
    try:
        return plan_trip(req, get_llm(), settings)
    except AgentError as e:
        raise HTTPException(422, str(e)) from e
    except LLMError as e:
        raise HTTPException(503, str(e)) from e


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"


@app.post("/api/plan/stream")
def plan_stream(req: TripRequest) -> StreamingResponse:
    """Server-Sent Events: `step` for each agent step, then `result` (or `error`).

    The agent runs in its own thread and hands events over a queue, so the whole run (and its
    trace) stays in one thread while the response streams.
    """
    events: queue.Queue[str | None] = queue.Queue()

    def worker() -> None:
        try:
            res = plan_trip(req, get_llm(), settings, on_step=lambda st: events.put(_sse("step", st.model_dump())))
            events.put(_sse("result", res.model_dump(mode="json")))
        except (AgentError, LLMError) as e:
            events.put(_sse("error", {"message": str(e)}))
        except Exception as e:  # never leave the client hanging
            log.exception("plan_stream failed")
            events.put(_sse("error", {"message": f"Unexpected error: {type(e).__name__}"}))
        finally:
            events.put(None)

    threading.Thread(target=worker, daemon=True, name="plan-stream").start()

    def stream() -> Iterator[str]:
        while (item := events.get()) is not None:
            yield item

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/api/media/destination", response_model=list[media.Photo])
def destination_media(q: str, count: int = 5) -> list[media.Photo]:
    """Landscape photos of a destination (Unsplash). Show the photographer credit with each."""
    return media.destination_photos(q[:120], max(1, min(count, 10)))


@app.post("/api/media/places", response_model=dict[str, media.PlaceInfo])
def places_media(body: PlacesIn) -> dict[str, media.PlaceInfo]:
    """Wikipedia photo + short description per located place, keyed by place name."""
    unique = list({p.name: p for p in body.places if p.lat is not None}.values())
    with ThreadPoolExecutor(max_workers=4) as pool:
        infos = pool.map(lambda p: media.place_info(p.name, body.destination, p.lat, p.lon), unique)
    return {p.name: info for p, info in zip(unique, infos) if info}
