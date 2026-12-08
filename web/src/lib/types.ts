// Mirrors api/app/schemas.py and api/app/tools/media.py.

export type Pace = "relaxed" | "balanced" | "packed";
export type GroupType = "solo" | "couple" | "family" | "friends";
export type Category =
  | "sight" | "food" | "nature" | "activity" | "shopping" | "transport" | "rest" | "nightlife";
export type Severity = "error" | "warning" | "info";
export type IssueKind =
  | "budget" | "timing" | "weather" | "pace" | "travel_time" | "place_not_found" | "holiday";

export interface TripRequest {
  destination: string;
  start_date: string; // YYYY-MM-DD
  days: number;
  budget: number;
  currency: string;
  travelers: number;
  group_type: GroupType;
  pace: Pace;
  interests: string[];
  notes: string;
}

export interface Place {
  name: string;
  lat: number | null;
  lon: number | null;
  status: "found" | "not_found" | "unchecked";
}

export interface Activity {
  start: string;
  end: string;
  title: string;
  place: Place;
  category: Category;
  outdoor: boolean;
  est_cost: number;
  notes: string;
  travel_from_prev_min: number | null;
}

export interface DayWeather {
  temp_max: number | null;
  temp_min: number | null;
  rain_prob: number | null;
  summary: string;
  source: "forecast" | "last_year";
}

export interface Day {
  day: number;
  date: string | null;
  theme: string;
  activities: Activity[];
  rainy_day_backup: string;
  weather: DayWeather | null;
}

export interface Itinerary {
  title: string;
  summary: string;
  days: Day[];
  accommodation_per_night: number;
  transport_estimate: number;
  tips: string[];
}

export interface Issue {
  kind: IssueKind;
  severity: Severity;
  day: number | null;
  message: string;
}

export interface Step {
  node: string;
  message: string;
}

export interface PlanResult {
  request: TripRequest;
  itinerary: Itinerary;
  issues: Issue[];
  score: number;
  total_cost: number;
  fix_rounds: number;
  provider: string;
  steps: Step[];
  first_draft: Itinerary | null;
  first_issues: Issue[];
}

export interface Photo {
  url: string;
  thumb: string;
  alt: string;
  color: string | null;
  author: string;
  author_url: string;
  source: "unsplash" | "wikipedia";
  source_url: string;
}

export interface PlaceInfo {
  name: string;
  title: string;
  extract: string;
  photo: Photo | null;
  url: string;
}
