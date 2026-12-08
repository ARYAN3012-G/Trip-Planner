"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useUser } from "@/components/auth/useUser";
import PlanView from "@/components/plan/PlanView";
import { getTrip, type SavedTrip } from "@/lib/trips";
import SignInPrompt from "./SignInPrompt";

export default function SavedTripView({ id }: { id: string }) {
  const { user, ready } = useUser();
  const [trip, setTrip] = useState<SavedTrip | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const validId = /^[0-9a-f-]{36}$/i.test(id);

  useEffect(() => {
    if (!user || !validId) return;
    getTrip(id).then(setTrip).catch((e: Error) => setError(e.message));
  }, [user, id, validId]);

  if (trip) return <PlanView request={trip.request} saved={{ id: trip.id, result: trip.result }} />;

  const notFound = !validId || trip === null;
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      {!ready || (user && trip === undefined && !error && validId) ? (
        <p className="text-ink-2" aria-live="polite">Opening your trip…</p>
      ) : !user ? (
        <SignInPrompt title="This trip is saved privately" body="Sign in with the Google account that saved it to open it." />
      ) : (
        <div className="text-center" role="alert">
          <h1 className="text-3xl font-bold">{notFound ? "Trip not found" : "Couldn't open this trip"}</h1>
          <p className="mt-2 text-ink-2">{notFound ? "It may have been deleted, or it was saved by another account." : error}</p>
          <Link href="/trips" className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 font-semibold text-bg transition hover:opacity-90">My trips</Link>
        </div>
      )}
    </main>
  );
}
