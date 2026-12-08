import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** False when the Supabase env vars are missing: sign-in and saving are hidden, planning still works. */
export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Browser-only Supabase client (publishable key; Row Level Security guards the data). */
export function supabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error("Supabase is not configured");
  if (typeof window === "undefined") throw new Error("supabase() is browser-only");
  client ??= createClient(url!, key!, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

/** Sends the user to Google and back to `/auth/callback`, which then returns them to `next`. */
export async function signInWithGoogle(next: string) {
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;
  const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  if (error) throw error;
}

export async function signOut() {
  await supabase().auth.signOut();
}

/** Only same-site paths, so the callback can't be used to bounce users to another site. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
