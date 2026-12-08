# TripPilot API

The agent behind TripPilot: it drafts a trip with an AI model, checks it against real data
(map, weather, travel times, budget, holidays), and fixes what fails. Design: [../docs/DESIGN.md](../docs/DESIGN.md).

## Setup (Windows)

```powershell
cd trip-planner\api
py -3.14 -m venv .venv            # Python 3.11+ works
.venv\Scripts\python -m pip install -e ".[dev]"
```

Keys are read from `trip-planner/.env` (copy `.env.example`). The agent needs at least one of
`GEMINI_API_KEY` or `GROQ_API_KEY`; map, weather, routing and holiday data need no keys.

## Run

```powershell
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000/docs to try the endpoints.

| Endpoint | What it does |
|---|---|
| `GET /health` | Status and the model chain (main → fallback → backup) |
| `POST /api/parse` | Free text → trip request |
| `POST /api/plan` | Trip request → checked plan (waits for the whole run) |
| `POST /api/plan/stream` | Same, as Server-Sent Events: `step` events, then `result` or `error` |

Plan one real trip from the terminal and see every step:

```powershell
.venv\Scripts\python -m scripts.smoke_plan "Kochi, Kerala" 3 30000
```

## Test

```powershell
.venv\Scripts\python -m pytest       # offline: fake AI and fake map data
.venv\Scripts\python -m ruff check app tests
```

## Layout

```
app/
  main.py          HTTP API (FastAPI)
  config.py        settings from ../.env
  schemas.py       TripRequest, Itinerary, Issue, PlanResult
  llm.py           JSON from Gemini → Gemini Lite → Groq, with retries and validation
  tracing.py       optional Langfuse tracing (no-op without keys)
  agent/graph.py   research → draft → enrich → check → fix loop (LangGraph)
  agent/checks.py  rule checks and the quality score (no AI)
  agent/prompts.py prompts for drafting, fixing and parsing
  tools/           geo (Photon + Nominatim), weather (Open-Meteo), routing (OSRM), holidays (Nager.Date)
scripts/smoke_plan.py  one live run, printed step by step
tests/             offline tests
```

## Tracing (Langfuse)

With `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` set, every plan is one trace in Langfuse:
the request and final result, a span per agent step, and every AI call (model, prompt, reply,
tokens). Without keys, or if Langfuse is down, planning works the same, just untraced.

## Data sources and limits

| Data | Service | Notes |
|---|---|---|
| Places | Photon, then Nominatim | Nominatim is paced at 1 request/second. Places are `unchecked` if both are down. |
| Weather | Open-Meteo | Forecast up to 16 days ahead, otherwise same dates last year |
| Travel time | OSRM public server | Driving times, straight-line estimate if it is down |
| Holidays | Nager.Date | Does not cover every country (e.g. India) |

These are free public services meant for light use. Before launch, cache results in the
database or host Photon/OSRM ourselves.
