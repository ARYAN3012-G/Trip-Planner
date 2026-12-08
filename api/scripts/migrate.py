"""Apply the SQL files in db/migrations to the Supabase database, in name order.

Usage:  python scripts/migrate.py
Needs DATABASE_URL in trip-planner/.env and the `db` extra (pip install -e ".[db]").
Each file is written to be safe to run again.
"""

from __future__ import annotations

import sys
from pathlib import Path

import psycopg
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    url = dotenv_values(ROOT.parent / ".env").get("DATABASE_URL")
    if not url:
        print("DATABASE_URL is missing from trip-planner/.env", file=sys.stderr)
        return 1
    files = sorted((ROOT / "db" / "migrations").glob("*.sql"))
    with psycopg.connect(url, autocommit=False) as conn:
        for f in files:
            conn.execute(f.read_text(encoding="utf-8"))
            print(f"applied {f.name}")
        conn.commit()
        n = conn.execute("select count(*) from public.trips").fetchone()[0]
        pol = conn.execute("select count(*) from pg_policies where tablename = 'trips'").fetchone()[0]
        print(f"trips table ready: {n} rows, {pol} policies")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
