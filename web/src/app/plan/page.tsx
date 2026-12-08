import type { Metadata } from "next";
import { Suspense } from "react";
import PlanEntry from "@/components/plan/PlanEntry";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Static so the route can prerender; PlanView sets the trip name as the tab title.
export const metadata: Metadata = { title: "Your trip" };

async function PlanFromUrl({ searchParams }: { searchParams: SearchParams }) {
  return <PlanEntry params={await searchParams} />;
}

export default function PlanPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="skeleton min-h-dvh" aria-label="Loading" />}>
      <PlanFromUrl searchParams={searchParams} />
    </Suspense>
  );
}
