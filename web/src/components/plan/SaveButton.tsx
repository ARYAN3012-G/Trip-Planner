"use client";

import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@/components/auth/useUser";
import { signInWithGoogle, supabaseConfigured } from "@/lib/supabase";
import { saveTrip, stashPendingSave } from "@/lib/trips";
import type { PlanResult, TripRequest } from "@/lib/types";

interface Props {
  request: TripRequest;
  result: PlanResult;
  planKey: string;
  savedId: string | null;
  onSaved: (id: string) => void;
  /** Save as soon as the user is signed in (they pressed Save before signing in). */
  autoSave: boolean;
}

export default function SaveButton({ request, result, planKey, savedId, onSaved, autoSave }: Props) {
  const { user, ready } = useUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tried = useRef(false);

  const save = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveTrip(request, result));
    } catch (e) {
      setError((e as Error).message || "Couldn't save");
    } finally {
      setBusy(false);
    }
  }, [request, result, onSaved]);

  useEffect(() => {
    if (autoSave && user && !savedId && !tried.current) {
      tried.current = true;
      void save();
    }
  }, [autoSave, user, savedId, save]);

  if (!supabaseConfigured || !ready) return null;

  if (savedId) {
    return (
      <Link href="/trips" title="Open My trips"
        className="flex h-10 items-center gap-2 rounded-full bg-teal-soft px-3 text-sm font-semibold text-teal sm:px-4">
        <BookmarkCheck className="size-4" aria-hidden /> <span className="hidden sm:inline">Saved</span>
      </Link>
    );
  }

  return (
    <button
      disabled={busy}
      title={error ?? (user ? "Keep this plan in My trips" : "Sign in with Google to keep this plan")}
      onClick={async () => {
        if (user) return save();
        setBusy(true);
        stashPendingSave(planKey, result);
        try {
          await signInWithGoogle(window.location.pathname + window.location.search);
        } catch {
          setBusy(false);
        }
      }}
      className={`flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold transition disabled:opacity-70 sm:px-4 ${error
        ? "border border-danger/50 text-danger" : "bg-ink text-bg hover:opacity-90"}`}
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
      <span className="hidden sm:inline">{error ? "Retry save" : "Save"}</span>
    </button>
  );
}
