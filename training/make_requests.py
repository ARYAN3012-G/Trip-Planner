"""Build the list of trip requests the teacher agent will plan.

Deterministic (fixed seed and base date) and saved to requests.json, so runs can resume and
anyone can rebuild the same dataset. Test destinations never appear in training, so the
evaluation shows whether the small model can plan places it has not seen.

Usage:  python make_requests.py [--train 450] [--test 50]
"""

from __future__ import annotations

import argparse
import json
import random
from datetime import date, timedelta

from common import REQUESTS_FILE

BASE_DATE = date(2026, 12, 10)
SEED = 20261208

# (destination, currency, budget per person per day: (low, high))
INDIA = (1500, 15000)
TRAIN_DESTINATIONS = [
    *[(d, "INR", INDIA) for d in [
        "Jaipur", "Udaipur", "Jodhpur", "Jaisalmer", "Agra", "Varanasi", "Rishikesh", "Manali", "Shimla",
        "Leh", "Amritsar", "Delhi", "Mumbai", "Goa", "Hampi", "Mysuru", "Bengaluru", "Coorg", "Ooty",
        "Munnar", "Alappuzha", "Kochi", "Puducherry", "Chennai", "Madurai", "Hyderabad", "Kolkata",
        "Darjeeling", "Gangtok", "Shillong", "Puri", "Khajuraho", "Aurangabad", "Pune", "Mahabaleshwar",
        "Port Blair", "Ahmedabad", "Bhuj", "Dharamshala", "Nainital"]],
    ("Bangkok", "THB", (900, 6000)), ("Chiang Mai", "THB", (800, 5000)), ("Phuket", "THB", (1000, 7000)),
    ("Ubud, Bali", "IDR", (400000, 3000000)), ("Singapore", "SGD", (60, 400)), ("Kuala Lumpur", "MYR", (120, 900)),
    ("Hanoi", "VND", (700000, 5000000)), ("Ho Chi Minh City", "VND", (700000, 5000000)),
    ("Tokyo", "JPY", (9000, 60000)), ("Kyoto", "JPY", (9000, 55000)), ("Seoul", "KRW", (80000, 500000)),
    ("Dubai", "AED", (250, 2000)), ("Istanbul", "EUR", (50, 350)), ("Paris", "EUR", (90, 600)),
    ("Rome", "EUR", (80, 500)), ("Barcelona", "EUR", (80, 500)), ("Amsterdam", "EUR", (90, 550)),
    ("Prague", "EUR", (60, 350)), ("London", "GBP", (80, 500)), ("Lisbon", "EUR", (70, 400)),
    ("Kathmandu", "INR", (2500, 15000)), ("Colombo", "INR", (3000, 16000)), ("Malé", "USD", (80, 800)),
    ("New York City", "USD", (120, 800)), ("Sydney", "AUD", (130, 800)),
]
TEST_DESTINATIONS = [
    *[(d, "INR", INDIA) for d in ["Bikaner", "Gokarna", "Kodaikanal", "Mussoorie", "Bhubaneswar", "Visakhapatnam"]],
    ("Osaka", "JPY", (9000, 55000)), ("Florence", "EUR", (80, 500)), ("Vienna", "EUR", (80, 500)),
    ("Hoi An", "VND", (600000, 4000000)), ("Siem Reap", "USD", (30, 300)), ("Kandy", "INR", (2500, 14000)),
]

GROUPS = [("solo", (1, 1)), ("couple", (2, 2)), ("family", (3, 5)), ("friends", (3, 6))]
PACES = ["relaxed", "balanced", "balanced", "packed"]
INTERESTS = ["history", "food", "nature", "beaches", "temples", "museums", "shopping", "nightlife",
             "architecture", "photography", "adventure", "art", "markets", "cafes", "wildlife", "hiking"]
NOTES = ["", "", "", "", "vegetarian food only", "no early mornings, start after 10am",
         "travelling with a toddler", "one of us uses a wheelchair", "first time in the city",
         "prefer public transport", "want one fancy dinner", "avoid long drives", "love street food",
         "arriving by train in the morning on day 1"]


def _round_budget(x: float) -> float:
    step = 10 ** max(0, len(str(int(x))) - 2)  # keep 2 significant figures
    return float(round(x / step) * step)


def make(split: str, n: int, rng: random.Random) -> list[dict]:
    dests = TRAIN_DESTINATIONS if split == "train" else TEST_DESTINATIONS
    out = []
    for i in range(n):
        dest, cur, (lo, hi) = dests[i % len(dests)] if i < len(dests) else rng.choice(dests)
        group, (tmin, tmax) = rng.choice(GROUPS)
        travelers = rng.randint(tmin, tmax)
        days = rng.choice([1, 2, 2, 3, 3, 3, 4, 4, 5, 6])
        # Log-uniform per-person spend; about 1 in 8 trips is deliberately tight to give the fixer work.
        ppd = lo * (hi / lo) ** rng.random()
        if rng.random() < 0.12:
            ppd = lo * rng.uniform(0.5, 0.9)
        out.append({
            "id": f"{split}-{i:04d}",
            "split": split,
            "request": {
                "destination": dest,
                "start_date": (BASE_DATE + timedelta(days=rng.randint(7, 200))).isoformat(),
                "days": days,
                "budget": _round_budget(ppd * travelers * days),
                "currency": cur,
                "travelers": travelers,
                "group_type": group,
                "pace": rng.choice(PACES),
                "interests": rng.sample(INTERESTS, rng.randint(1, 3)),
                "notes": rng.choice(NOTES),
            },
        })
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--train", type=int, default=450)
    ap.add_argument("--test", type=int, default=50)
    a = ap.parse_args()
    rng = random.Random(SEED)
    rows = make("train", a.train, rng) + make("test", a.test, rng)
    REQUESTS_FILE.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {len(rows)} requests ({a.train} train, {a.test} test) to {REQUESTS_FILE.name}")


if __name__ == "__main__":
    main()
