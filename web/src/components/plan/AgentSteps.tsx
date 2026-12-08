"use client";

import { CheckCircle2, CloudSun, Flag, Loader2, MapPinned, PenLine, SearchCheck, Wrench } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Step } from "@/lib/types";

const NODE_META: Record<string, { icon: typeof CloudSun; label: string }> = {
  research: { icon: CloudSun, label: "Research" },
  draft: { icon: PenLine, label: "Draft" },
  enrich: { icon: MapPinned, label: "Map" },
  check: { icon: SearchCheck, label: "Check" },
  fix: { icon: Wrench, label: "Fix" },
  finalize: { icon: Flag, label: "Done" },
};

const NEXT_HINT: Record<string, string> = {
  "": "Finding your destination and checking the weather…",
  research: "Writing your day-by-day plan…",
  draft: "Pinning every stop on the map and timing the routes…",
  enrich: "Checking the plan against weather, budget and travel times…",
  check: "Fixing what didn't work…",
  fix: "Re-checking the fixed plan…",
  "check-ok": "Finishing up…",
};

const PROGRESS: Record<string, number> = { "": 6, research: 18, draft: 48, enrich: 64, check: 78, fix: 88, finalize: 100 };

/** Rough progress (0-100) from the last step the agent reported. */
export function stepProgress(steps: Step[]) {
  return PROGRESS[steps.at(-1)?.node ?? ""] ?? 50;
}

export default function AgentSteps({ steps, done }: { steps: Step[]; done: boolean }) {
  const last = steps.at(-1)?.node ?? "";
  const hint = NEXT_HINT[last === "check" && steps.at(-1)?.message.startsWith("All") ? "check-ok" : last];
  return (
    <ol className="relative space-y-1" aria-live="polite">
      <span className="absolute bottom-5 left-[19px] top-5 w-px bg-line-strong" aria-hidden />
      <AnimatePresence initial={false}>
        {steps.map((s, i) => {
          const meta = NODE_META[s.node] ?? { icon: CheckCircle2, label: s.node };
          const isFix = s.node === "fix";
          return (
            <motion.li
              key={`${i}-${s.message}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex items-start gap-3 py-1.5"
            >
              <span className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border ${isFix
                ? "border-amber/30 bg-amber-soft text-amber" : "border-teal/25 bg-teal-soft text-teal"}`}>
                <meta.icon className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{meta.label}</p>
                <p className="text-[15px] leading-snug text-ink">{s.message}</p>
              </div>
            </motion.li>
          );
        })}
        {!done && hint && (
          <motion.li key={`pending-${steps.length}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative flex items-center gap-3 py-1.5">
            <span className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent-soft">
              <Loader2 className="size-[18px] animate-spin text-accent" aria-hidden />
            </span>
            <p className="text-[15px] font-medium text-ink-2">{hint}</p>
          </motion.li>
        )}
      </AnimatePresence>
    </ol>
  );
}
