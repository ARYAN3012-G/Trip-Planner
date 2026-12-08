"use client";

import Link from "next/link";
import { paramsToRequest } from "@/lib/format";
import PlanView from "./PlanView";

/** Parses the trip from the URL in the browser (defaults like "start in 30 days" use today's date). */
export default function PlanEntry({ params }: { params: Record<string, string | string[] | undefined> }) {
  const req = paramsToRequest(params);
  if (!req) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <h1 className="text-3xl font-bold">No trip to plan yet</h1>
          <p className="mt-2 text-ink-2">Start from the home page and tell TripPilot where you want to go.</p>
          <Link href="/" className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 font-semibold text-bg transition hover:opacity-90">
            Plan a trip
          </Link>
        </div>
      </main>
    );
  }
  const example = typeof params.example === "string" && /^[a-z0-9-]{1,40}$/.test(params.example) ? params.example : undefined;
  return <PlanView request={req} example={example} />;
}
