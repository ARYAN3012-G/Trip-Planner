"use client";

/* eslint-disable @next/next/no-img-element -- Unsplash images are hotlinked as their API terms require */
import { ArrowLeft, CalendarDays, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import AccountButton from "@/components/auth/AccountButton";
import { useUser } from "@/components/auth/useUser";
import Logo from "@/components/Logo";
import { destinationPhotos } from "@/lib/api";
import { addDays, niceDate } from "@/lib/format";
import { supabaseConfigured } from "@/lib/supabase";
import { deleteTrip, listTrips, type TripSummary } from "@/lib/trips";
import type { Photo } from "@/lib/types";
import SignInPrompt from "./SignInPrompt";

function scoreTone(score: number | null) {
  if (score == null) return "text-ink-3";
  return score >= 85 ? "text-teal" : score >= 60 ? "text-accent" : "text-[#ff8a7a]";
}

function TripCard({ trip, onDelete }: { trip: TripSummary; onDelete: () => void }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    destinationPhotos(trip.destination, 1).then((p) => setPhoto(p[0] ?? null));
  }, [trip.destination]);
  const end = trip.start_date && trip.days ? addDays(trip.start_date, trip.days - 1) : null;
  return (
    <li className="group relative overflow-hidden rounded-3xl border border-line bg-surface-1 transition hover:border-accent/40">
      <Link href={`/trips/${trip.id}`} className="block">
        <div className="relative h-40 bg-surface-2" style={{ backgroundColor: photo?.color ?? undefined }}>
          {photo && <img src={photo.thumb ?? photo.url} alt={photo.alt} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
          <div className="absolute inset-0 bg-gradient-to-t from-surface-1 via-surface-1/20 to-transparent" />
          <span className={`absolute right-3 top-3 rounded-full bg-bg/70 px-2.5 py-1 text-sm font-semibold backdrop-blur ${scoreTone(trip.score)}`}>
            {trip.score ?? "–"}<span className="text-ink-3">/100</span>
          </span>
        </div>
        <div className="p-4 pt-1">
          <h2 className="line-clamp-2 font-display text-lg font-semibold leading-snug">{trip.title}</h2>
          <p className="mt-1 text-sm text-ink-2">{trip.destination}</p>
          {trip.start_date && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-3">
              <CalendarDays className="size-3.5" aria-hidden /> {niceDate(trip.start_date)}{end && ` – ${niceDate(end)}`} · {trip.days} {trip.days === 1 ? "day" : "days"}
            </p>
          )}
        </div>
      </Link>
      <button
        onClick={() => (confirm ? onDelete() : setConfirm(true))}
        onBlur={() => setConfirm(false)}
        aria-label={confirm ? "Confirm delete" : `Delete ${trip.title}`}
        className={`absolute bottom-3 right-3 flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs transition ${confirm
          ? "bg-[#ff6b5a] text-white" : "text-ink-3 opacity-0 hover:bg-white/5 hover:text-ink focus:opacity-100 group-hover:opacity-100"}`}
      >
        <Trash2 className="size-3.5" aria-hidden /> {confirm && "Delete?"}
      </button>
    </li>
  );
}

export default function MyTrips() {
  const { user, ready } = useUser();
  const [trips, setTrips] = useState<TripSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    listTrips().then(setTrips).catch((e: Error) => setError(e.message));
  }, [user]);

  const remove = async (id: string) => {
    const before = trips;
    setTrips((t) => t?.filter((x) => x.id !== id) ?? null);
    try {
      await deleteTrip(id);
    } catch (e) {
      setTrips(before);
      setError((e as Error).message);
    }
  };

  return (
    <div className="aurora min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5 sm:px-8">
        <Logo />
        <div className="ml-auto flex items-center gap-2">
          <Link href="/" className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10">
            <ArrowLeft className="size-4" aria-hidden /> Home
          </Link>
          <AccountButton />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-6 sm:px-8">
        {!supabaseConfigured ? (
          <p className="text-ink-2">Saving trips needs Supabase settings in <code>.env.local</code>.</p>
        ) : !ready ? (
          <div className="skeleton h-40 rounded-3xl" aria-label="Loading" />
        ) : !user ? (
          <div className="pt-16">
            <SignInPrompt title="Your saved trips" body="Sign in with Google to keep the plans you like and open them on any device." />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">Saved</p>
                <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight sm:text-5xl">My trips</h1>
              </div>
              <Link href="/#plan" className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 font-semibold text-[#1a1206]">
                <Plus className="size-4" aria-hidden /> Plan a new trip
              </Link>
            </div>
            {error && <p role="alert" className="mt-6 rounded-2xl border border-[#ff6b5a]/40 bg-[#ff6b5a]/10 px-4 py-3 text-sm">{error}</p>}
            {trips == null ? (
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => <li key={i} className="skeleton h-64 rounded-3xl" />)}
              </ul>
            ) : trips.length === 0 ? (
              <div className="mt-10 rounded-3xl border border-dashed border-line p-10 text-center text-ink-2">
                No saved trips yet. Plan one and press <span className="text-ink">Save</span> at the top of the page.
              </div>
            ) : (
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {trips.map((t) => <TripCard key={t.id} trip={t} onDelete={() => remove(t.id)} />)}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
}
