"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const KEY = "trippilot:theme";

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}

/** True when the dark theme is on (false while rendering on the server). */
export function useIsDark() {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useIsDark();
  const flip = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      /* storage blocked */
    }
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className={`grid size-10 place-items-center rounded-full border border-line bg-surface-1 text-ink-2 transition hover:text-ink hover:shadow-card ${className}`}
    >
      <Sun className="size-[18px] scale-0 rotate-90 transition duration-300 dark:scale-100 dark:rotate-0 col-start-1 row-start-1" aria-hidden />
      <Moon className="size-[18px] scale-100 rotate-0 transition duration-300 dark:scale-0 dark:-rotate-90 col-start-1 row-start-1" aria-hidden />
    </button>
  );
}
