import { supabase } from "./supabase";
import type { PlanResult, TripRequest } from "./types";

export interface TripSummary {
  id: string;
  title: string;
  destination: string;
  start_date: string | null;
  days: number | null;
  score: number | null;
  created_at: string;
}

export interface SavedTrip extends TripSummary {
  request: TripRequest;
  result: PlanResult;
}

export async function saveTrip(request: TripRequest, result: PlanResult): Promise<string> {
  const { data, error } = await supabase()
    .from("trips")
    .insert({
      title: result.itinerary.title.slice(0, 200) || `${request.days} days in ${request.destination}`,
      destination: request.destination.slice(0, 200),
      start_date: request.start_date || null,
      days: request.days,
      score: result.score,
      request,
      result,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function listTrips(): Promise<TripSummary[]> {
  const { data, error } = await supabase()
    .from("trips")
    .select("id,title,destination,start_date,days,score,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data as TripSummary[];
}

/** Null when the trip doesn't exist or belongs to someone else (RLS hides it). */
export async function getTrip(id: string): Promise<SavedTrip | null> {
  const { data, error } = await supabase().from("trips").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as SavedTrip | null;
}

export async function deleteTrip(id: string): Promise<void> {
  const { error } = await supabase().from("trips").delete().eq("id", id);
  if (error) throw error;
}

/* A plan made before signing in is kept here while the user visits Google, so it isn't planned again. */
const PENDING = "trippilot:pending-save";

export function stashPendingSave(key: string, result: PlanResult) {
  try {
    sessionStorage.setItem(PENDING, JSON.stringify({ key, result }));
  } catch {
    /* storage full or blocked: the plan is simply re-made */
  }
}

export function takePendingSave(key: string): PlanResult | null {
  try {
    const raw = sessionStorage.getItem(PENDING);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { key: string; result: PlanResult };
    if (saved.key !== key) return null;
    sessionStorage.removeItem(PENDING);
    return saved.result;
  } catch {
    return null;
  }
}
