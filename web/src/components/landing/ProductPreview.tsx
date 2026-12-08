"use client";

import { Check, CloudRain, Footprints, Landmark, ShieldCheck, Sun, UtensilsCrossed, Waves, Wrench } from "lucide-react";
import { motion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

const STOPS = [
  { time: "09:00", title: "Fort Kochi heritage walk", place: "Fort Kochi", icon: Landmark, cost: "Free" },
  { time: "12:30", title: "Seafood lunch at Kayees", place: "Mattancherry", icon: UtensilsCrossed, cost: "₹900" },
  { time: "16:00", title: "Kerala Folklore Museum", place: "Thevara", icon: Landmark, cost: "₹600" },
];

const PINS = [
  { x: 78, y: 118, n: 1 },
  { x: 150, y: 86, n: 2 },
  { x: 232, y: 150, n: 3 },
];

/** An animated, illustrative mock of a finished plan, shown under the hero. */
export default function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-5xl">
      {/* Floating notes */}
      <motion.div initial={{ opacity: 0, x: -30, y: 10 }} whileInView={{ opacity: 1, x: 0, y: 0 }} viewport={{ once: true }}
        transition={{ delay: 1.6, duration: 0.7, ease: EASE }}
        className="absolute -left-24 top-28 z-20 hidden w-64 animate-float rounded-2xl border border-line bg-surface-1 p-3.5 shadow-pop xl:block">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber">
          <Wrench className="size-3.5" aria-hidden /> Fixed before you saw it
        </div>
        <p className="mt-1.5 text-sm font-medium leading-snug">
          <CloudRain className="mr-1 inline size-4 text-sky" aria-hidden />
          80% rain on Day 2 — beach moved to sunny Day 3
        </p>
      </motion.div>
      <motion.div initial={{ opacity: 0, x: 30, y: 10 }} whileInView={{ opacity: 1, x: 0, y: 0 }} viewport={{ once: true }}
        transition={{ delay: 2, duration: 0.7, ease: EASE }}
        className="absolute -right-24 bottom-20 z-20 hidden animate-float rounded-2xl border border-line bg-surface-1 p-3.5 shadow-pop [animation-delay:1.5s] xl:block">
        <p className="text-xs font-medium text-ink-3">Budget check</p>
        <p className="mt-0.5 flex items-center gap-1.5 font-display text-lg font-bold">
          ₹37,800 <span className="text-sm font-medium text-ink-3">of ₹40,000</span>
          <span className="grid size-5 place-items-center rounded-full bg-teal text-white"><Check className="size-3" aria-hidden /></span>
        </p>
      </motion.div>

      {/* App frame */}
      <motion.div initial={{ opacity: 0, y: 40, rotateX: 8 }} whileInView={{ opacity: 1, y: 0, rotateX: 0 }} viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 1, ease: EASE }} style={{ transformPerspective: 1400 }}
        className="relative overflow-hidden rounded-[26px] border border-line bg-surface-1 shadow-pop">
        <div className="flex items-center gap-2 border-b border-line bg-surface-2/60 px-4 py-3">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 hidden truncate rounded-full bg-surface-1 px-3 py-1 text-xs text-ink-3 sm:block">trippilot.app/plan · 3 days in Kochi</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-teal-soft px-2.5 py-1 text-xs font-semibold text-teal">
            <ShieldCheck className="size-3.5" aria-hidden /> 96 / 100
          </span>
        </div>

        <div className="grid md:grid-cols-[1.1fr_1fr]">
          {/* Day timeline */}
          <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">Day 2 · Wed 16 Dec</p>
                <p className="font-display text-xl font-bold sm:text-2xl">Spice routes & sea breeze</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs text-ink-2">
                <Sun className="size-3.5 text-amber" aria-hidden /> 31°
              </span>
            </div>
            <ol className="relative mt-5 space-y-3">
              <span className="absolute bottom-4 left-[19px] top-4 w-px bg-line-strong" aria-hidden />
              {STOPS.map((s, i) => (
                <motion.li key={s.title} initial={{ opacity: 0, x: -14 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
                  transition={{ delay: 0.5 + i * 0.25, duration: 0.5, ease: EASE }}
                  className="relative flex items-center gap-3">
                  <span className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-1 text-ink-2">
                    <s.icon className="size-[18px]" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl border border-line bg-surface-2/50 px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{s.title}</p>
                      <p className="shrink-0 text-xs font-semibold tabular-nums">{s.cost}</p>
                    </div>
                    <p className="text-xs text-ink-3">{s.time} · {s.place}</p>
                  </div>
                </motion.li>
              ))}
              <motion.li initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 1.4 }}
                className="flex items-center gap-2 pl-[52px] text-xs text-ink-3">
                <Footprints className="size-3.5" aria-hidden /> 12 min walk between stops
              </motion.li>
            </ol>
          </div>

          {/* Mini map */}
          <div className="relative hidden min-h-[300px] border-l border-line bg-[#eef3ee] md:block dark:bg-[#1a2420]">
            <svg viewBox="0 0 300 260" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
              <path d="M0 190 C60 175 90 215 150 205 S250 170 300 190 L300 260 L0 260 Z" className="fill-[#cfe3f5] dark:fill-[#17303f]" />
              <path d="M210 0 C200 60 240 90 230 130 S260 200 300 210 L300 0 Z" className="fill-[#cfe3f5] dark:fill-[#17303f]" />
              {["M0 60 L300 100", "M40 0 L120 260", "M0 140 L300 150", "M180 0 L150 260", "M90 30 L280 240"].map((d) => (
                <path key={d} d={d} className="stroke-white dark:stroke-white/10" strokeWidth="5" fill="none" />
              ))}
              <motion.path d="M78 118 C100 90 125 80 150 86 S210 120 232 150" fill="none" stroke="#e8502a" strokeWidth="3.5"
                strokeLinecap="round" strokeDasharray="1 0" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }}
                transition={{ delay: 0.9, duration: 1.4, ease: "easeInOut" }} />
              {PINS.map((p, i) => (
                <motion.g key={p.n} initial={{ opacity: 0, y: -20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                  transition={{ delay: 0.6 + i * 0.3, type: "spring", stiffness: 300, damping: 15 }}>
                  <circle cx={p.x} cy={p.y} r="13" fill="#e8502a" stroke="#fff" strokeWidth="3" />
                  <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{p.n}</text>
                </motion.g>
              ))}
            </svg>
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-surface-1/90 px-2.5 py-1 text-xs font-medium shadow-card backdrop-blur">
              <Waves className="size-3.5 text-sky" aria-hidden /> Arabian Sea
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
