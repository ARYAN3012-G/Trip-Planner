import type { Itinerary, TripRequest } from "./types";

export function money(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString()} ${currency}`;
  }
}

export function shortMoney(amount: number, currency = "INR"): string {
  if (currency === "INR" && amount >= 1000) {
    const short = (n: number) => n.toFixed(1).replace(/\.0$/, "");
    return amount >= 100000 ? `₹${short(amount / 100000)}L` : `₹${short(amount / 1000)}k`;
  }
  return money(amount, currency);
}

export function niceDate(iso: string | null, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...opts });
}

/** YYYY-MM-DD in local time (toISOString would shift to UTC and can land on the previous day). */
function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return localIso(d);
}

export function todayPlus(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return localIso(d);
}

export interface BudgetSplit {
  stay: number;
  transport: number;
  activities: number;
  food: number;
}

/** Split the plan's estimated cost into the four budget buckets shown on the page. */
export function budgetSplit(it: Itinerary): BudgetSplit {
  const nights = Math.max(it.days.length - 1, 0);
  const split: BudgetSplit = {
    stay: it.accommodation_per_night * nights,
    transport: it.transport_estimate,
    activities: 0,
    food: 0,
  };
  for (const d of it.days) {
    for (const a of d.activities) {
      if (a.category === "food") split.food += a.est_cost;
      else if (a.category === "transport") split.transport += a.est_cost;
      else split.activities += a.est_cost;
    }
  }
  return split;
}

// ---- Trip request <-> URL (so a plan link can be shared and reloaded) ----

export function requestToParams(r: TripRequest): URLSearchParams {
  const p = new URLSearchParams({
    d: r.destination,
    s: r.start_date,
    n: String(r.days),
    b: String(Math.round(r.budget)),
    c: r.currency,
    t: String(r.travelers),
    g: r.group_type,
    p: r.pace,
  });
  if (r.interests.length) p.set("i", r.interests.join(","));
  if (r.notes) p.set("x", r.notes);
  return p;
}

type Params = Record<string, string | string[] | undefined>;

export function paramsToRequest(sp: Params): TripRequest | null {
  const get = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const destination = get("d")?.trim();
  if (!destination) return null;
  const clampInt = (v: string | undefined, def: number, lo: number, hi: number) => {
    const n = Number.parseInt(v ?? "", 10);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
  };
  const group = get("g");
  const pace = get("p");
  const start = get("s");
  return {
    destination,
    start_date: start && /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : todayPlus(30),
    days: clampInt(get("n"), 3, 1, 14),
    budget: clampInt(get("b"), 30000, 1, 100_000_000),
    currency: (get("c") ?? "INR").toUpperCase().slice(0, 3),
    travelers: clampInt(get("t"), 2, 1, 20),
    group_type: (["solo", "couple", "family", "friends"].includes(group ?? "") ? group : "friends") as TripRequest["group_type"],
    pace: (["relaxed", "balanced", "packed"].includes(pace ?? "") ? pace : "balanced") as TripRequest["pace"],
    interests: (get("i") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12),
    notes: (get("x") ?? "").slice(0, 1000),
  };
}
