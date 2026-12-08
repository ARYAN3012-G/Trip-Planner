"use client";

import { useState } from "react";
import { GoogleMark } from "@/components/auth/AccountButton";
import { signInWithGoogle } from "@/lib/supabase";

export default function SignInPrompt({ title, body }: { title: string; body: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="glass mx-auto max-w-md rounded-3xl p-8 text-center">
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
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
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-semibold text-[#1f2937] hover:bg-white/90 disabled:opacity-60"
      >
        <GoogleMark className="size-5" /> {busy ? "Opening Google…" : "Continue with Google"}
      </button>
    </div>
  );
}
