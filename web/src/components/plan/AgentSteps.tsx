"use client";

import { CheckCircle2, CloudSun, Loader2, MapPinned, PenLine, SearchCheck, Wrench, Flag } from "lucide-react";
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

export default function AgentSteps({ steps, done }: { steps: Step[]; done: boolean }) {
  const last = steps.at(-1)?.node ?? "";
  const hint = NEXT_HINT[last === "check" && steps.at(-1)?.message.startsWith("All") ? "check-ok" : last];
  return (
    <ol className="relative space-y-1" aria-live="polite">
      <span className="absolute bottom-3 left-[19px] top-3 w-px bg-gradient-to-b from-teal/40 via-line to-transparent" aria-hidden />
      <AnimatePresence initial={false}>
        {steps.map((s, i) => {
          const meta = NODE_META[s.node] ?? { icon: CheckCircle2, label: s.node };
          const isFix = s.node === "fix";
          return (
            <motion.li
              key={`${i}-${s.message}`}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex items-start gap-3 py-1.5"
            >
              <span className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border ${isFix
                ? "border-accent/40 bg-accent/10 text-accent" : "border-teal/30 bg-surface-1 text-teal"}`}>
                <meta.icon className="size-[18px]" aria-hidden />
              </span>
              <div className="pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{meta.label}</p>
                <p className="text-[15px] text-ink">{s.message}</p>
              </div>
            </motion.li>
          );
        })}
        {!done && hint && (
          <motion.li key={`pending-${steps.length}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative flex items-center gap-3 py-1.5">
            <span className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-1">
              <Loader2 className="size-[18px] animate-spin text-ink-2" aria-hidden />
            </span>
            <p className="text-[15px] text-ink-2">{hint}</p>
          </motion.li>
        )}
      </AnimatePresence>
    </ol>
  );
}
