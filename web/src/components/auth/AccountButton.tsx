"use client";

/* eslint-disable @next/next/no-img-element -- Google profile photos are small external images */
import { BookmarkCheck, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signInWithGoogle, signOut, supabaseConfigured } from "@/lib/supabase";
import { useUser } from "./useUser";

export function GoogleMark({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9Z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44Z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9Z" />
    </svg>
  );
}

/** "Sign in" when signed out; the user's avatar with a small menu when signed in. */
export default function AccountButton() {
  const { user, ready } = useUser();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!supabaseConfigured) return null;
  if (!ready) return <span className="skeleton size-10 rounded-full" aria-hidden />;

  if (!user) {
    return (
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogle(window.location.pathname + window.location.search);
          } catch {
            setBusy(false);
          }
        }}
        className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface-1 px-3 text-sm font-medium text-ink transition hover:shadow-card disabled:opacity-60 sm:px-4"
      >
        <GoogleMark /> <span className="hidden sm:inline">{busy ? "Opening Google…" : "Sign in"}</span>
      </button>
    );
  }

  const name = (user.user_metadata?.full_name as string | undefined) ?? user.email ?? "You";
  const avatar = user.user_metadata?.avatar_url as string | undefined;
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account"
        className="grid size-10 place-items-center overflow-hidden rounded-full border-2 border-surface-1 bg-surface-2 text-sm font-semibold shadow-card ring-1 ring-line transition hover:ring-accent/60">
        {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : name.slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-line bg-surface-1 p-2 text-sm shadow-pop">
          <div className="px-3 py-2">
            <p className="truncate font-medium text-ink">{name}</p>
            {user.email && <p className="truncate text-xs text-ink-3">{user.email}</p>}
          </div>
          <Link role="menuitem" href="/trips" onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-ink-2 hover:bg-surface-2 hover:text-ink">
            <BookmarkCheck className="size-4" aria-hidden /> My trips
          </Link>
          <button role="menuitem" onClick={async () => { setOpen(false); await signOut(); }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-ink-2 hover:bg-surface-2 hover:text-ink">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
