"use client";

import { useState } from "react";
import { GoogleMark } from "@/components/auth/AccountButton";
import { signInWithGoogle } from "@/lib/supabase";

export default function SignInPrompt({ title, body }: { title: string; body: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="card mx-auto max-w-md rounded-[28px] p-8 text-center shadow-pop sm:p-10">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-ink-2">{body}</p>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogle(window.location.pathname);
          } catch {
            setBusy(false);
          }
        }}
        className="mt-7 inline-flex h-12 items-center gap-2.5 rounded-full border border-line-strong bg-surface-1 px-6 font-semibold text-ink shadow-card transition hover:shadow-pop disabled:opacity-60"
      >
        <GoogleMark className="size-5" /> {busy ? "Opening Google…" : "Continue with Google"}
      </button>
    </div>
  );
}
