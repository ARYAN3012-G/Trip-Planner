import type { Photo, PlaceInfo, PlanResult, Step, TripRequest } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {}

async function asJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* not JSON */
    }
    throw new ApiError(detail);
  }
  return res.json() as Promise<T>;
}

function networkError(e: unknown): never {
  if (e instanceof ApiError || (e instanceof DOMException && e.name === "AbortError")) throw e;
  throw new ApiError(`Can't reach the TripPilot server at ${API_URL}. Is the API running?`);
}

export async function parseTrip(text: string): Promise<TripRequest> {
  try {
    const res = await fetch(`${API_URL}/api/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return await asJson<TripRequest>(res);
  } catch (e) {
    networkError(e);
  }
}

export interface StreamHandlers {
  onStep: (step: Step) => void;
  signal?: AbortSignal;
}

/** POST /api/plan/stream and read its Server-Sent Events until `result` or `error`. */
export async function streamPlan(req: TripRequest, { onStep, signal }: StreamHandlers): Promise<PlanResult> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/plan/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(req),
      signal,
    });
  } catch (e) {
    networkError(e);
  }
  if (!res.ok || !res.body) await asJson(res);

  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      const event = raw.match(/^event: (.*)$/m)?.[1];
      const data = raw.match(/^data: (.*)$/m)?.[1];
      if (!event || data === undefined) continue;
      const payload = JSON.parse(data);
      if (event === "step") onStep(payload as Step);
      else if (event === "result") return payload as PlanResult;
      else if (event === "error") throw new ApiError(payload.message ?? "Planning failed");
    }
  }
  throw new ApiError("The connection closed before the plan was ready. Please try again.");
}

export async function destinationPhotos(q: string, count = 5): Promise<Photo[]> {
  try {
    const res = await fetch(`${API_URL}/api/media/destination?q=${encodeURIComponent(q)}&count=${count}`);
    return res.ok ? ((await res.json()) as Photo[]) : [];
  } catch {
    return [];
  }
}

export async function placesMedia(
  destination: string,
  places: { name: string; lat: number | null; lon: number | null }[],
): Promise<Record<string, PlaceInfo>> {
  try {
    const res = await fetch(`${API_URL}/api/media/places`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination, places }),
    });
    return res.ok ? ((await res.json()) as Record<string, PlaceInfo>) : {};
  } catch {
    return {};
  }
}
