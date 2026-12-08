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
          <h1 className="font-display text-3xl font-semibold">No trip to plan yet</h1>
          <p className="mt-2 text-ink-2">Start from the home page and tell TripPilot where you want to go.</p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 font-semibold text-[#1a1206]">
            Plan a trip
          </Link>
        </div>
      </main>
    );
  }
  const example = typeof params.example === "string" && /^[a-z0-9-]{1,40}$/.test(params.example) ? params.example : undefined;
  return <PlanView request={req} example={example} />;
}
