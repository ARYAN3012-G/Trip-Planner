import type { Metadata } from "next";
import { Suspense } from "react";
import SavedTripView from "@/components/trips/SavedTripView";

// Static so the route can prerender; the trip is private and loads in the browser.
export const metadata: Metadata = { title: "Saved trip" };

async function TripFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SavedTripView id={id} />;
}

export default function SavedTripPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton min-h-dvh" aria-label="Loading" />}>
      <TripFromParams params={params} />
    </Suspense>
  );
}
