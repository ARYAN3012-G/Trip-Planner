"use client";

import { MessageSquareText, SearchCheck, Sparkles, Wrench } from "lucide-react";
import { motion, useScroll, useSpring } from "motion/react";
import { useRef } from "react";
import Reveal from "./Reveal";

const STEPS = [
  { icon: MessageSquareText, title: "You describe it", text: "Plain words: where, when, budget, who's coming and what you love. TripPilot fills in the rest.", tone: "text-sky bg-sky-soft" },
  { icon: Sparkles, title: "AI drafts every day", text: "Morning to night: real places, meals, timings and costs, sized for your group and pace.", tone: "text-accent bg-accent-soft" },
  { icon: SearchCheck, title: "Checked against reality", text: "Every stop is found on the map, timed on real roads, and checked against the forecast, holidays and your budget.", tone: "text-teal bg-teal-soft" },
  { icon: Wrench, title: "Problems get fixed", text: "Rain on beach day? A stop too far away? Over budget? The agent rewrites just that part and checks again.", tone: "text-amber bg-amber-soft" },
];

export default function HowItWorks() {
  const list = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 75%", "end 55%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <section id="how" className="scroll-mt-20 border-y border-line bg-surface-1/60 py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:gap-20 lg:px-8">
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">How it works</p>
          <h2 className="mt-3 text-4xl font-bold leading-[1.05] sm:text-5xl">
            An agent that plans, <span className="font-serif font-normal italic text-gradient">checks</span> and fixes.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-2">
            Most AI trip planners stop at a nice-sounding list. TripPilot treats its first draft as a draft, and tests it
            against live data before you see it.
          </p>
        </Reveal>

        <ol ref={list} className="relative space-y-5">
          <span className="absolute bottom-6 left-[27px] top-6 w-0.5 rounded-full bg-line" aria-hidden />
          <motion.span style={{ scaleY: fill }} className="absolute bottom-6 left-[27px] top-6 w-0.5 origin-top rounded-full bg-gradient-to-b from-accent to-teal" aria-hidden />
          {STEPS.map((s, i) => (
            <Reveal key={s.title} as="li" delay={i * 0.05} className="relative flex gap-5">
              <span className={`relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl border border-line shadow-card ${s.tone}`}>
                <s.icon className="size-6" aria-hidden />
              </span>
              <div className="card flex-1 p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">Step {i + 1}</p>
                <h3 className="mt-1 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
