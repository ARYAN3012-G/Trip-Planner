"use client";

import { ArrowRight, Car, Check, CloudRain, MapPin, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import Globe from "@/components/Globe";
import HeroBackdrop from "./HeroBackdrop";
import PromptBox from "./PromptBox";

const EASE = [0.22, 1, 0.36, 1] as const;
const EXAMPLE_URL =
  "/plan?d=Kochi%2C+Kerala&s=2026-12-15&n=3&b=30000&c=INR&t=2&g=friends&p=balanced&i=food%2Chistory%2Cbeaches&example=kochi";

function Words({ text, delay = 0, className = "" }: { text: string; delay?: number; className?: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <motion.span key={`${w}-${i}`} className="inline-block"
          initial={{ opacity: 0, y: "0.45em", rotateX: -50, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, rotateX: 0, filter: "blur(0px)" }}
          transition={{ delay: delay + i * 0.09, duration: 0.8, ease: EASE }}>
          <span className={className}>{w}</span>&nbsp;
        </motion.span>
      ))}
    </>
  );
}

/** Small "check" cards that float over the globe. */
const NOTES = [
  { icon: CloudRain, tone: "text-sky bg-sky-soft", title: "Rain on Day 2", text: "Beach moved to sunny Day 3", pos: "left-[4%] top-[10%] lg:left-[12%]", delay: 1.4, float: "0s", show: "" },
  { icon: Check, tone: "text-teal bg-teal-soft", title: "Budget check", text: "₹37,800 of ₹40,000", pos: "right-[4%] top-[6%] lg:right-[12%]", delay: 1.7, float: "-2s", show: "" },
  { icon: Car, tone: "text-accent bg-accent-soft", title: "Route timed", text: "Amber Fort → Jal Mahal · 14 min", pos: "left-[16%] top-[48%] lg:left-[20%]", delay: 2, float: "-4s", show: "hidden md:flex" },
  { icon: MapPin, tone: "text-amber bg-amber-soft", title: "15 stops pinned", text: "Every place found on the map", pos: "right-[14%] top-[44%] lg:right-[19%]", delay: 2.3, float: "-1s", show: "hidden md:flex" },
];

export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden pt-28 sm:pt-36">
      <HeroBackdrop />

      <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-surface-1/80 py-1.5 pl-1.5 pr-4 text-[13px] font-medium text-ink-2 shadow-card backdrop-blur">
          <span className="relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-teal-soft px-2 py-0.5 text-xs font-semibold text-teal">
            <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-teal opacity-75" /><span className="relative inline-flex size-1.5 rounded-full bg-teal" /></span>
            AI agent
          </span>
          <span className="sm:hidden">Checked against live data</span>
          <span className="hidden sm:inline">Checked against live weather, maps &amp; your budget</span>
        </motion.p>

        <h1 className="mx-auto mt-6 max-w-5xl text-[clamp(2.7rem,8vw,6.25rem)] font-bold leading-[1.02] tracking-[-0.035em] [perspective:800px]">
          <Words text="Plan trips that" />
          <br />
          <Words text="actually work." delay={0.3}
            className="text-gradient animate-shine bg-[length:200%_auto] font-serif font-normal italic tracking-[-0.01em]" />
        </h1>

        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65, duration: 0.7, ease: EASE }}
          className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
          Tell TripPilot where you&apos;re headed. It plans every day, checks the plan against the real world,
          and fixes what doesn&apos;t work — before you ever see it.
        </motion.p>

        <motion.div id="plan" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.8, ease: EASE }}
          className="mx-auto mt-9 max-w-3xl scroll-mt-28">
          <PromptBox />
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-5">
          <Link href={EXAMPLE_URL} className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 transition hover:text-accent">
            Or watch an example: 3 days in Kochi
            <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden />
          </Link>
        </motion.div>
      </div>

      {/* Globe stage: a big spinning globe rising from the bottom, with orbit rings and floating checks */}
      <div className="relative mt-6 h-[300px] sm:mt-10 sm:h-[430px] lg:h-[540px]">
        <motion.div initial={{ opacity: 0, y: 120 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 1.6, ease: EASE }}
          className="absolute left-1/2 top-0 w-[min(1120px,165vw)] -translate-x-1/2">
          {/* Orbit rings */}
          <div className="pointer-events-none absolute inset-[-6%] animate-spin-slow rounded-full border border-dashed border-line-strong" aria-hidden>
            <span className="absolute left-1/2 top-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_16px_4px_rgb(232_80_42/0.5)]" />
          </div>
          <div className="pointer-events-none absolute inset-[-13%] animate-spin-rev rounded-full border border-line" aria-hidden>
            <span className="absolute bottom-[14%] right-[6%] size-2.5 rounded-full bg-teal shadow-[0_0_14px_4px_rgb(11_143_125/0.45)]" />
            <span className="absolute left-[8%] top-[20%] size-2 rounded-full bg-sky shadow-[0_0_12px_3px_rgb(37_99_201/0.4)]" />
          </div>
          <div className="absolute inset-[10%] rounded-full bg-teal/15 blur-[80px]" aria-hidden />
          <Globe speed={0.0018} />
        </motion.div>

        {NOTES.map((n) => (
          <motion.div key={n.title} initial={{ opacity: 0, y: 24, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: n.delay, duration: 0.7, ease: EASE }} className={`absolute z-10 ${n.pos} ${n.show || "flex"}`}>
            <div className="flex animate-float items-center gap-3 rounded-2xl border border-line bg-surface-1/85 p-2.5 pr-4 text-left shadow-pop backdrop-blur-xl"
              style={{ animationDelay: n.float }}>
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${n.tone}`}><n.icon className="size-[18px]" aria-hidden /></span>
              <span>
                <span className="block text-[13px] font-bold leading-tight">{n.title}</span>
                <span className="block text-xs text-ink-2">{n.text}</span>
              </span>
            </div>
          </motion.div>
        ))}

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }}
          className="absolute bottom-24 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-surface-1/80 px-4 py-2 text-xs font-semibold text-ink-2 shadow-card backdrop-blur md:inline-flex">
          <ShieldCheck className="size-4 text-teal" aria-hidden /> Drag the globe · every arc is a trip planned and checked
        </motion.div>

        {/* Fade the globe into the page */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-bg via-bg/70 to-transparent" aria-hidden />
      </div>
    </section>
  );
}
