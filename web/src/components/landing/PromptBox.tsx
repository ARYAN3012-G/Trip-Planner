"use client";

import { ArrowRight, Loader2, Wand2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { parseTrip } from "@/lib/api";
import { requestToParams } from "@/lib/format";
import type { TripRequest } from "@/lib/types";
import TripForm from "./TripForm";

const EXAMPLES = [
  "5 days in Kerala, ₹40k, 2 friends who love food and beaches",
  "Weekend in Jaipur with my parents, relaxed, forts and local food",
  "4 days in Manali for a couple, ₹35k, snow and cafés",
  "A week in Bali on a ₹1.2L budget, surfing and temples",
];

export default function PromptBox() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<TripRequest | null>(null);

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

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        {parsed ? (
          <motion.div key="form" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <TripForm initial={parsed} onSubmit={plan} onCancel={() => setParsed(null)} />
          </motion.div>
        ) : (
          <motion.div key="prompt" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
              className="glass group relative rounded-3xl p-2 transition focus-within:border-accent/40 focus-within:shadow-[0_0_0_4px_rgb(245_177_76/0.08)]"
            >
              <label htmlFor="trip-prompt" className="sr-only">Describe your trip</label>
              <textarea
                id="trip-prompt"
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void submit();
                  }
                }}
                placeholder="Where to? e.g. 5 days in Kerala, ₹40k, 2 friends, love food & beaches"
                className="w-full resize-none bg-transparent px-4 pt-3 text-lg text-ink outline-none placeholder:text-ink-3"
                maxLength={2000}
              />
              <div className="flex items-center justify-between gap-3 px-2 pb-1">
                <span className="hidden items-center gap-1.5 pl-2 text-xs text-ink-3 sm:flex">
                  <Wand2 className="size-3.5" aria-hidden /> Say it however you like: dates, budget, who&apos;s going
                </span>
                <button
                  type="submit"
                  disabled={loading || text.trim().length < 3}
                  className="ml-auto flex items-center gap-2 rounded-2xl bg-gradient-to-r from-accent to-accent-strong px-5 py-3 font-semibold text-[#1a1206] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ArrowRight className="size-5" aria-hidden />}
                  {loading ? "Reading…" : "Start planning"}
                </button>
              </div>
            </form>
            {error && <p role="alert" className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">{error}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => void submit(ex)} disabled={loading}
                  className="rounded-full border border-line bg-white/[0.03] px-3.5 py-1.5 text-sm text-ink-2 transition hover:border-teal/40 hover:bg-teal/5 hover:text-ink disabled:opacity-50">
                  {ex}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
