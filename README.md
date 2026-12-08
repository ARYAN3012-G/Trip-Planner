# TripPilot

AI trip-planning agent that plans a trip, **checks the plan against real data** (map, weather,
travel times, budget, holidays) and **fixes what fails** before showing it.

| Part | Status |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | Design, data model, checks, roadmap |
| [api/](api/) | Agent + HTTP API (Python, FastAPI, LangGraph) — working, tested |
| [web/](web/) | Website (Next.js 16) — working: live planning, map, budget, checks, calendar export, PDF, installable app, Google sign-in, saved trips |
| [api/db/migrations/](api/db/migrations/) | Supabase tables (saved trips, Row Level Security) — applied |
| [training/](training/) | Fine-tuning (SFT + DPO on checked plans, Qwen3-1.7B QLoRA) — pipeline built and tested; teacher data being generated |

Secrets live in `.env` (git-ignored); see `.env.example` for every key and where to get it.

## Run it locally

```bash
# 1. API (port 8000)
cd api
python -m venv .venv && .venv/Scripts/pip install -e ".[dev,db]"
.venv/Scripts/python -m uvicorn app.main:app --port 8000

# 2. Database tables (once; safe to repeat)
.venv/Scripts/python scripts/migrate.py

# 3. Website (port 3000), in another terminal
cd web
cp .env.example .env.local   # fill in the API URL and the Supabase URL + publishable key
npm install
npm run dev
```

Open http://localhost:3000. To try the page without waiting for the agent, use
"see an example plan" on the home page.

### Google sign-in

In Supabase → Authentication → URL Configuration, the **Site URL** should be
`http://localhost:3000` and **Redirect URLs** should include `http://localhost:3000/**`
(add the real site address there too when it is deployed). Without the redirect entry,
sign-in still works but returns to the home page instead of the page you were on.
