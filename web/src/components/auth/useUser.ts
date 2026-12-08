"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";

/** The signed-in user (null when signed out); `ready` turns true once the session has been read. */
export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);
  useEffect(() => {
    if (!supabaseConfigured) return;
    const sb = supabase();
    let live = true;
    sb.auth.getSession().then(({ data }) => {
      if (!live) return;
      setUser(data.session?.user ?? null);
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return { user, ready };
}
