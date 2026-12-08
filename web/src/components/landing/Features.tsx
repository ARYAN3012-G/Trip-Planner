"use client";

import { ArrowRight, CalendarPlus, CalendarX2, Car, CloudRain, CloudSun, FileText, Link2, MapPinned, Route, Sun, Wallet } from "lucide-react";
import { motion } from "motion/react";
import Reveal from "./Reveal";

const EASE = [0.22, 1, 0.36, 1] as const;
const inView = { once: true, margin: "-60px" } as const;

function Shell({ icon: Icon, title, text, className = "", children }: {
  icon: typeof Sun; title: string; text: string; className?: string; children?: React.ReactNode;
}) {
  return (
    <div className={`card group flex h-full flex-col overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:shadow-pop ${className}`}>
      <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-ink transition group-hover:bg-accent group-hover:text-white">
        <Icon className="size-5" aria-hidden />
      </span>
      <h3 className="mt-5 text-xl font-bold">{title}</h3>
      <p className="mt-1.5 leading-relaxed text-ink-2">{text}</p>
      {children && <div className="mt-6 flex-1">{children}</div>}
    </div>
  );
}

function WeatherDemo() {
  const days = [
    { d: "Mon", icon: Sun, rain: 5 },
    { d: "Tue", icon: CloudRain, rain: 80 },
    { d: "Wed", icon: Sun, rain: 10 },
    { d: "Thu", icon: CloudSun, rain: 20 },
    { d: "Fri", icon: Sun, rain: 0 },
  ];
  return (
    <div className="grid grid-cols-5 gap-2">
      {days.map((x, i) => (
        <motion.div key={x.d} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={inView}
          transition={{ delay: i * 0.08, ease: EASE }}
          className={`rounded-2xl border p-2 text-center ${x.rain >= 60 ? "border-sky/40 bg-sky-soft" : "border-line bg-surface-2/50"}`}>
          <p className="text-[11px] font-semibold text-ink-3">{x.d}</p>
          <x.icon className={`mx-auto my-1.5 size-6 ${x.rain >= 60 ? "text-sky" : "text-amber"}`} aria-hidden />
          <p className="text-[11px] tabular-nums text-ink-2">{x.rain}%</p>
        </motion.div>
      ))}
      <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={inView} transition={{ delay: 0.7 }}
        className="col-span-5 mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2">
        🏖️ Beach day <ArrowRight className="size-3.5 text-accent" aria-hidden /> moved from Tue to Wed
      </motion.p>
    </div>
  );
}

function BudgetDemo() {
  const parts = [
    { w: 42, c: "var(--series-1)", l: "Stay" },
    { w: 18, c: "var(--series-2)", l: "Transport" },
    { w: 14, c: "var(--series-3)", l: "Activities" },
    { w: 18, c: "var(--series-4)", l: "Food" },
  ];
  return (
    <div>
      <div className="flex h-3.5 gap-[2px] overflow-hidden rounded-full bg-surface-2">
        {parts.map((p, i) => (
          <motion.span key={p.l} className="h-full first:rounded-l-full" style={{ background: p.c }}
            initial={{ width: 0 }} whileInView={{ width: `${p.w}%` }} viewport={inView} transition={{ delay: 0.2 + i * 0.12, duration: 0.7, ease: EASE }} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {parts.map((p) => (
          <span key={p.l} className="inline-flex items-center gap-1.5 text-xs text-ink-2">
            <span className="size-2 rounded-full" style={{ background: p.c }} aria-hidden /> {p.l}
          </span>
        ))}
      </div>
      <p className="mt-3 text-sm font-semibold text-teal">₹36,900 of ₹40,000 · ₹3,100 spare</p>
    </div>
  );
}

function RouteDemo() {
  return (
    <div className="space-y-2">
      {[
        { a: "Amber Fort", b: "Jal Mahal", m: 14 },
        { a: "Jal Mahal", b: "Hawa Mahal", m: 11 },
      ].map((r, i) => (
        <motion.div key={r.a} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={inView}
          transition={{ delay: 0.2 + i * 0.15, ease: EASE }}
          className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2/50 px-3 py-2 text-sm">
          <span className="truncate font-medium">{r.a}</span>
          <ArrowRight className="size-3.5 shrink-0 text-ink-3" aria-hidden />
          <span className="truncate font-medium">{r.b}</span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs text-ink-2"><Car className="size-3.5" aria-hidden />{r.m} min</span>
        </motion.div>
      ))}
    </div>
  );
}

function ScoreDemo() {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 80 80" className="size-20 -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="7" />
        <motion.circle cx="40" cy="40" r={R} fill="none" stroke="var(--teal)" strokeWidth="7" strokeLinecap="round" strokeDasharray={C}
          initial={{ strokeDashoffset: C }} whileInView={{ strokeDashoffset: C * 0.06 }} viewport={inView} transition={{ duration: 1.4, ease: EASE }} />
      </svg>
      <div>
        <p className="font-display text-3xl font-bold">94<span className="text-base font-medium text-ink-3">/100</span></p>
        <p className="text-sm text-ink-2">Excellent plan</p>
      </div>
    </div>
  );
}

export default function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">Features</p>
          <h2 className="mt-3 text-4xl font-bold leading-[1.05] sm:text-5xl">Everything a good trip needs. Nothing it doesn&apos;t.</h2>
        </Reveal>

        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-6">
          <Reveal className="lg:col-span-3">
            <Shell icon={CloudSun} title="Weather-aware days" text="Outdoor plans land on dry days, and every day comes with a rainy-day backup.">
              <WeatherDemo />
            </Shell>
          </Reveal>
          <Reveal className="lg:col-span-3" delay={0.06}>
            <Shell icon={Wallet} title="A budget you can trust" text="Stay, transport, food and tickets add up to your number — or the plan is fixed until they do.">
              <BudgetDemo />
            </Shell>
          </Reveal>
          <Reveal className="lg:col-span-2" delay={0.04}>
            <Shell icon={Route} title="Realistic timing" text="Real road travel times between stops, so no day is impossible.">
              <RouteDemo />
            </Shell>
          </Reveal>
          <Reveal className="lg:col-span-2" delay={0.08}>
            <Shell icon={MapPinned} title="Quality you can see" text="Every plan gets a score from the checks it passed.">
              <ScoreDemo />
            </Shell>
          </Reveal>
          <Reveal className="lg:col-span-2" delay={0.12}>
            <Shell icon={CalendarX2} title="Holidays & closures" text="Public holidays are flagged so you know when sights may be busy or shut.">
              <div className="rounded-2xl border border-amber/30 bg-amber-soft px-3 py-2.5 text-sm">
                <p className="font-semibold text-amber">Day 3 · Diwali</p>
                <p className="text-ink-2">Expect crowds; markets close early.</p>
              </div>
            </Shell>
          </Reveal>
          <Reveal className="md:col-span-2 lg:col-span-6" delay={0.04}>
            <div className="card flex flex-col items-start gap-6 p-6 sm:p-8 md:flex-row md:items-center">
              <div className="flex-1">
                <h3 className="text-xl font-bold">Save it, share it, take it with you</h3>
                <p className="mt-1.5 text-ink-2">Keep plans in your account, share a link, add every stop to your calendar, or download a clean PDF.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { i: Link2, l: "Share link" },
                  { i: CalendarPlus, l: "Calendar" },
                  { i: FileText, l: "PDF" },
                ].map((x) => (
                  <span key={x.l} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm font-medium">
                    <x.i className="size-4 text-accent" aria-hidden /> {x.l}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
