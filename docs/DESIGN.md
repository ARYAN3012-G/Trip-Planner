# TripPilot — Design

AI trip-planning agent that **plans, checks the plan against real data, and fixes it**
before showing it. Later, a small fine-tuned model takes over drafting.

## 1. Goals

1. A day-by-day itinerary that works in real life: right weather, reachable stops,
   within budget, a pace the traveller asked for.
2. Every plan carries the problems found and fixed, and a quality score.
3. Free to run: free data APIs, free model tiers, a backup model when limits hit.
4. The plan → check → fix loop doubles as the data generator for fine-tuning.

Non-goals for v1: booking, live prices, opening-hours checks (planned v2).

## 2. Defaults chosen (change any of them)

| Decision | Default |
|---|---|
| Scope | Worldwide, tuned for India (₹ default, monsoon awareness) |
| Login | Guests can plan; sign in with Google to save and share trips |
| Main model | `gemini-3.5-flash`, then `gemini-3.5-flash-lite` (Google AI Studio) |
| Backup model | `openai/gpt-oss-120b` on Groq |
| Language | English |

## 3. Architecture

```
web/ (Next.js, later) ──SSE──▶ api/ (FastAPI)
                                  │
                                  ▼
                         LangGraph agent
   research ─▶ draft ─▶ enrich ─▶ check ─┬─▶ finalize
                          ▲              │ blocking issues
                          └──── fix ◀────┘ (max 2 rounds)
                                  │
       tools: Photon geocoding · Open-Meteo weather · OSRM travel times · Nager.Date holidays
       LLM:   Gemini 3.5 Flash ─▶ Gemini 3.5 Flash-Lite ─▶ Groq (on error / rate limit)
       data:  Supabase Postgres + pgvector (saved trips, later)
       trace: Langfuse (one trace per plan: steps, AI calls, tokens)
```

### Agent steps

| Step | Does | Uses |
|---|---|---|
| research | Finds the destination, weather for each day, public holidays | Photon, Open-Meteo, Nager.Date |
| draft | Writes the itinerary as JSON | LLM |
| enrich | Finds coordinates of every stop, travel times between stops, attaches dates and weather | Photon, OSRM |
| check | Runs rule checks (below), no LLM | — |
| fix | Rewrites only what the issues point at | LLM |
| finalize | Quality score, totals | — |

### Checks

| Check | Rule | Severity |
|---|---|---|
| budget | estimated total > budget | error |
| timing | bad time, end before start, overlap | error |
| weather | outdoor stop on a day with rain chance ≥ 60 % | warning |
| pace | more sights than the pace allows (relaxed 3, balanced 4, packed 6), or fewer than its minimum (1, 2, 3) | warning |
| travel_time | next stop can't be reached in the gap (+15 min slack), or a leg > 2 h | warning |
| place_not_found | sight not found near the destination (possible made-up place); restaurants missing from the map are only a note | warning / info |
| holiday | trip day is a public holiday | info |

Errors and warnings trigger a fix round; info does not.
Score = 100 − 15 × errors − 5 × warnings (min 0).

## 4. Data model (itinerary JSON)

```jsonc
{
  "title": "5 Days of Backwaters & Beaches",
  "summary": "…",
  "accommodation_per_night": 3000,      // whole group, trip currency
  "transport_estimate": 6000,           // between cities / airport, whole trip
  "tips": ["…"],
  "days": [{
    "day": 1, "date": "2027-01-10",     // date filled by the agent
    "theme": "Fort Kochi heritage",
    "rainy_day_backup": "Indo-Portuguese Museum",
    "weather": {"temp_max": 31, "temp_min": 24, "rain_prob": 20, "summary": "Partly cloudy", "source": "forecast"},
    "activities": [{
      "start": "09:00", "end": "11:00",
      "title": "Walk the Chinese fishing nets",
      "place": {"name": "Chinese Fishing Nets, Fort Kochi", "lat": 9.968, "lon": 76.243},
      "category": "sight",              // sight|food|nature|activity|shopping|transport|rest|nightlife
      "outdoor": true,
      "est_cost": 0,                    // whole group
      "notes": "Best at sunrise"
    }]
  }]
}
```

Weather `source` is `forecast` (within 16 days) or `last_year` (same dates last year,
as a rough guide).

## 5. API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | — | status, which models are configured |
| POST | `/api/parse` | `{"text": "5 days in Kerala, ₹40k, 2 friends"}` | `TripRequest` |
| POST | `/api/plan` | `TripRequest` | `PlanResult` (itinerary, issues, score, steps) |
| POST | `/api/plan/stream` | `TripRequest` | Server-Sent Events: `step` …, then `result` |

## 6. Roadmap

| Phase | Scope |
|---|---|
| 0 Design | this doc ✅ |
| 1 Agent core | api/ agent, tools, checks, tests ← in progress |
| 2 Website | Next.js 15, Tailwind, shadcn/ui, Framer Motion, MapLibre, 3D globe, streaming steps |
| 3 Product | Supabase login, saved trips, PDF/.ics export, share links, PWA, Unsplash + Wikipedia photos |
| 4 Deploy | Docker, Vercel + Railway/Fly, GitHub Actions, Langfuse, domain |
| 5 Fine-tuning | generate checked plans → SFT (Qwen 2.5 3B, QLoRA, Unsloth) → DPO on failed vs fixed plans → eval vs base and Gemini. Local RTX 4070 (8 GB) or Colab |
| 6 Standout | group voting, budget comparison, live replanning |

## 7. Fine-tuning data (from this loop)

Every agent run records: request, first draft, issues, fixed plan, final score.
- **SFT set:** request → final plan, only plans with score ≥ 85 and no errors.
- **DPO set:** chosen = fixed plan, rejected = draft with issues.
