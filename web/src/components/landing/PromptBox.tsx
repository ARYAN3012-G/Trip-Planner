"use client";

import { ArrowUp, Loader2, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { parseTrip } from "@/lib/api";
import { requestToParams } from "@/lib/format";
import type { TripRequest } from "@/lib/types";
import TripForm from "./TripForm";

const EXAMPLES = [
  { emoji: "🌴", text: "5 days in Kerala, ₹40k, 2 friends who love food and beaches" },
  { emoji: "🏰", text: "Weekend in Jaipur with my parents, relaxed, forts and local food" },
  { emoji: "🏔️", text: "4 days in Manali for a couple, ₹35k, snow and cafés" },
  { emoji: "🌊", text: "A week in Bali on a ₹1.2L budget, surfing and temples" },
];

/** Fill the prompt from anywhere on the page: window.dispatchEvent(new CustomEvent(PROMPT_EVENT, { detail: text })). */
export const PROMPT_EVENT = "trippilot:prompt";

const TYPED = [
  "4 days in Goa with friends, ₹30k, beaches and nightlife",
  "Weekend in Udaipur for a couple, lakes and palaces",
  "5 days in Tokyo, food, anime and temples",
  "3 days in Rishikesh, solo, rafting and yoga, ₹15k",
];

/** Types example trips into the empty box's placeholder, one letter at a time. */
function useTypedPlaceholder(active: boolean) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    let n = 0;
    let deleting = false;
    let timer = 0;
    const step = () => {
      const full = TYPED[i];
      n += deleting ? -1 : 1;
      setShown(full.slice(0, n));
      let wait = deleting ? 18 : 45;
      if (!deleting && n === full.length) {
        deleting = true;
        wait = 2200;
      } else if (deleting && n === 0) {
        deleting = false;
        i = (i + 1) % TYPED.length;
        wait = 400;
      }
      timer = window.setTimeout(step, wait);
    };
    timer = window.setTimeout(step, 1400);
    return () => window.clearTimeout(timer);
  }, [active]);
  return shown;
}

export default function PromptBox() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<TripRequest | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const typed = useTypedPlaceholder(text === "" && !parsed);

  useEffect(() => {
    const fill = (e: Event) => {
      const value = (e as CustomEvent<string>).detail;
      setParsed(null);
      setText(value);
      document.getElementById("plan")?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => area.current?.focus(), 450);
    };
    window.addEventListener(PROMPT_EVENT, fill);
    return () => window.removeEventListener(PROMPT_EVENT, fill);
  }, []);

  const submit = async (value = text) => {
    if (value.trim().length < 3 || loading) return;
    setText(value);
    setLoading(true);
    setError(null);
    try {
      setParsed(await parseTrip(value.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const plan = (r: TripRequest) => router.push(`/plan?${requestToParams(r).toString()}`);
  const canSend = text.trim().length >= 3 && !loading;

  return (
    <div className="w-full">
      <AnimatePresence mode="wait" initial={false}>
        {parsed ? (
          <motion.div key="form" initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <TripForm initial={parsed} onSubmit={plan} onCancel={() => setParsed(null)} />
          </motion.div>
        ) : (
          <motion.div key="prompt" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
              className="group relative rounded-[28px] bg-gradient-to-br from-accent/50 via-line-strong to-teal/50 p-[1.5px] shadow-pop transition focus-within:from-accent focus-within:to-teal"
            >
              <div className="rounded-[26.5px] bg-surface-1 p-2.5 sm:p-3">
                <label htmlFor="trip-prompt" className="sr-only">Describe your trip</label>
                <textarea
                  ref={area}
                  id="trip-prompt"
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void submit();
                    }
                  }}
                  placeholder={`Where to? ${typed ? `Try “${typed}”` : "Describe your trip…"}`}
                  className="block min-h-[72px] w-full resize-none bg-transparent px-3 pt-2 text-base leading-relaxed text-ink outline-none placeholder:text-ink-3 sm:text-lg"
                  maxLength={2000}
                />
                <div className="mt-1 flex items-center justify-between gap-3 pl-3">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-3 sm:text-[13px]">
                    <Sparkles className="size-3.5 shrink-0 text-accent" aria-hidden />
                    <span className="truncate">Dates, budget, who&apos;s going — say it any way you like</span>
                  </span>
                  <button
                    type="submit"
                    disabled={!canSend}
                    aria-label="Start planning"
                    className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-4 font-semibold text-bg transition enabled:hover:scale-[1.03] enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 sm:px-5"
                  >
                    {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ArrowUp className="size-5" aria-hidden />}
                    <span className="hidden sm:inline">{loading ? "Reading…" : "Plan it"}</span>
                  </button>
                </div>
              </div>
            </form>
            {error && (
              <p role="alert" className="mt-3 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">{error}</p>
            )}
            <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
              {EXAMPLES.map((ex, i) => (
                <motion.button key={ex.text} type="button" onClick={() => void submit(ex.text)} disabled={loading}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.07 }}
                  className="shrink-0 rounded-full border border-line bg-surface-1/80 px-3.5 py-2 text-[13px] text-ink-2 shadow-card transition hover:-translate-y-0.5 hover:border-accent/40 hover:text-ink disabled:opacity-50">
                  <span className="mr-1.5" aria-hidden>{ex.emoji}</span>{ex.text}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
