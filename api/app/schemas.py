"""Data models shared by the agent, the API and (later) the training pipeline."""

from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Pace = Literal["relaxed", "balanced", "packed"]
GroupType = Literal["solo", "couple", "family", "friends"]
Category = Literal["sight", "food", "nature", "activity", "shopping", "transport", "rest", "nightlife"]
IssueKind = Literal[
    "budget", "timing", "weather", "pace", "travel_time", "place_not_found", "holiday"
]
Severity = Literal["error", "warning", "info"]

# Categories that count towards "how packed is this day".
SIGHTSEEING = {"sight", "nature", "activity", "shopping", "nightlife"}


class TripRequest(BaseModel):
    destination: str = Field(min_length=2, max_length=120)
    start_date: dt.date
    days: int = Field(ge=1, le=14)
    budget: float = Field(gt=0, description="Total for the whole group, in `currency`")
    currency: str = Field(default="INR", min_length=3, max_length=3)
    travelers: int = Field(default=1, ge=1, le=20)
    group_type: GroupType = "solo"
    pace: Pace = "balanced"
    interests: list[str] = Field(default_factory=list, max_length=12)
    notes: str = Field(default="", max_length=1000)

    @field_validator("currency")
    @classmethod
    def _upper(cls, v: str) -> str:
        return v.upper()


class Place(BaseModel):
    name: str
    lat: float | None = None
    lon: float | None = None
    # Set by the agent: found on the map, not on the map, or map service unreachable.
    status: Literal["found", "not_found", "unchecked"] = "unchecked"


class Activity(BaseModel):
    start: str = Field(description="HH:MM, 24h")
    end: str = Field(description="HH:MM, 24h")
    title: str
    place: Place
    category: Category = "sight"
    outdoor: bool = False
    est_cost: float = Field(default=0, ge=0, description="Whole group, trip currency")
    notes: str = ""
    travel_from_prev_min: int | None = None  # filled by the agent


class DayWeather(BaseModel):
    temp_max: float | None = None
    temp_min: float | None = None
    rain_prob: float | None = None  # 0-100
    summary: str = ""
    source: Literal["forecast", "last_year"] = "forecast"


class Day(BaseModel):
    day: int = Field(ge=1)
    date: dt.date | None = None  # filled by the agent
    theme: str = ""
    activities: list[Activity] = Field(default_factory=list)
    rainy_day_backup: str = ""
    weather: DayWeather | None = None  # filled by the agent


class Itinerary(BaseModel):
    title: str
    summary: str = ""
    days: list[Day]
    accommodation_per_night: float = Field(default=0, ge=0)
    transport_estimate: float = Field(default=0, ge=0)
    tips: list[str] = Field(default_factory=list)

    def nights(self) -> int:
        return max(len(self.days) - 1, 0)

    def activities_cost(self) -> float:
        return sum(a.est_cost for d in self.days for a in d.activities)

    def total_cost(self) -> float:
        return (
            self.activities_cost()
            + self.accommodation_per_night * self.nights()
            + self.transport_estimate
        )


class Issue(BaseModel):
    kind: IssueKind
    severity: Severity
    day: int | None = None
    message: str


class Step(BaseModel):
    node: str
    message: str


class PlanResult(BaseModel):
    request: TripRequest
    itinerary: Itinerary
    issues: list[Issue]
    score: int
    total_cost: float
    fix_rounds: int
    provider: str
    steps: list[Step]
    # Kept for the fine-tuning pipeline (draft vs fixed plan).
    first_draft: Itinerary | None = None
    first_issues: list[Issue] = Field(default_factory=list)
