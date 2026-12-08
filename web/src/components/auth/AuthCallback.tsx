"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeNext, supabase, supabaseConfigured } from "@/lib/supabase";

/** Google sends the user back here with a one-time code; trade it for a session, then go on. */
export default function AuthCallback() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const finish = async () => {
      const params = new URLSearchParams(window.location.search);
      const problem = params.get("error_description") ?? params.get("error");
      if (problem) return setError(problem);
      if (!supabaseConfigured) return setError("Sign-in is not set up on this site.");
      const sb = supabase();
      const code = params.get("code");
      // The client may already have swapped the code itself (detectSessionInUrl); a session means done.
      const { data } = await sb.auth.getSession();
      if (!data.session && code) {
        const { error: err } = await sb.auth.exchangeCodeForSession(code);
        if (err) return setError(err.message);
      }
      router.replace(safeNext(params.get("next")));
    };
    void finish();
  }, [router]);

  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      {error ? (
        <div role="alert">
          <h1 className="text-3xl font-bold">Couldn&apos;t sign you in</h1>
          <p className="mt-2 max-w-md text-ink-2">{error}</p>
          <Link href="/" className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 font-semibold text-bg transition hover:opacity-90">Back home</Link>
        </div>
      ) : (
        <p className="text-ink-2" aria-live="polite">Signing you in…</p>
      )}
    </main>
  );
}
