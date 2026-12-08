import { CloudSun, Map, ShieldCheck, Sparkles, Route, Wallet, Wrench, MessageSquareText } from "lucide-react";
import Globe from "@/components/Globe";
import AccountButton from "@/components/auth/AccountButton";
import Logo from "@/components/Logo";
import PromptBox from "@/components/landing/PromptBox";
import Reveal from "@/components/landing/Reveal";

const EXAMPLE_URL =
  "/plan?d=Kochi%2C+Kerala&s=2026-12-15&n=3&b=30000&c=INR&t=2&g=friends&p=balanced&i=food%2Chistory%2Cbeaches&example=kochi";

const STEPS = [
  { icon: MessageSquareText, title: "You describe it", text: "Plain words: where, when, budget, who's coming, what you love." },
  { icon: Sparkles, title: "AI drafts every day", text: "Morning to night, with real places, meals and costs for your group." },
  { icon: ShieldCheck, title: "Checked against reality", text: "Live weather, maps, travel times, holidays and your budget." },
  { icon: Wrench, title: "Problems get fixed", text: "Rainy beach day? Too far to reach? It rewrites just that part." },
];

const FEATURES = [
  { icon: CloudSun, title: "Weather-aware", text: "Outdoor plans land on dry days; every day has a rainy-day backup." },
  { icon: Route, title: "Realistic timing", text: "Real travel times between stops, so no day is impossible." },
  { icon: Wallet, title: "Budget you can trust", text: "Stay, transport, food and tickets add up to your number." },
  { icon: Map, title: "See it on a map", text: "Every stop pinned, each day's route drawn, photos of the places." },
];

export default function Home() {
  return (
    <main className="relative overflow-hidden">
      <div className="aurora pointer-events-none absolute inset-0 -z-10" aria-hidden />

      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-6 text-sm text-ink-2">
          <a href="#how" className="hidden hover:text-ink sm:inline">How it works</a>
          <a href="#features" className="hidden hover:text-ink sm:inline">Features</a>
          <a href="#plan" className="rounded-full border border-line px-4 py-2 text-ink hover:border-accent/50">Plan a trip</a>
          <AccountButton />
        </nav>
      </header>

      <section id="plan" className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-12">
        <div className="relative z-10">
          <Reveal>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal/25 bg-teal/10 px-3 py-1 text-sm text-teal">
              <ShieldCheck className="size-4" aria-hidden /> Plans checked against real weather, maps &amp; budget
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Trips that <span className="text-gradient italic">actually</span> work.
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-5 max-w-xl text-lg text-ink-2">
              Tell TripPilot where you want to go. It plans every day, then checks the plan against the real world and
              fixes what doesn&apos;t work before you ever see it.
            </p>
          </Reveal>
          <Reveal delay={0.15} className="mt-8">
            <PromptBox />
            <a href={EXAMPLE_URL} className="mt-5 inline-flex items-center gap-1.5 text-sm text-ink-2 underline-offset-4 hover:text-accent hover:underline">
              Or see an example plan: 3 days in Kochi →
            </a>
          </Reveal>
        </div>

        <Reveal delay={0.2} className="relative mx-auto w-full max-w-[640px]">
          <div className="absolute inset-[12%] rounded-full bg-teal/10 blur-3xl" aria-hidden />
          <Globe />
          <div className="glass absolute bottom-[12%] left-0 hidden rounded-2xl px-4 py-3 text-sm sm:block">
            <p className="text-ink-3">Day 2 · Fort Kochi</p>
            <p className="font-medium">☔ 80% rain → beach moved to Day 3</p>
          </div>
          <div className="glass absolute right-0 top-[14%] hidden rounded-2xl px-4 py-3 text-sm sm:block">
            <p className="text-ink-3">Budget check</p>
            <p className="font-medium text-teal">₹37,800 of ₹40,000 ✓</p>
          </div>
        </Reveal>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <Reveal>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">How it works</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            An agent that plans, checks, and fixes.
          </h2>
        </Reveal>
        <ol className="mt-12 grid gap-4 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.08} as="li" className="glass relative rounded-3xl p-6">
              <span className="absolute right-5 top-5 font-display text-5xl font-semibold text-white/5">{i + 1}</span>
              <s.icon className="size-7 text-teal" aria-hidden />
              <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.06} className="rounded-3xl border border-line bg-gradient-to-b from-surface-1 to-transparent p-6">
              <span className="grid size-11 place-items-center rounded-2xl bg-accent/10 text-accent">
                <f.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-5 font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{f.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-ink-3 sm:flex-row sm:px-8">
          <Logo />
          <p>Map data © OpenStreetMap contributors · Weather by Open-Meteo · Photos from Unsplash &amp; Wikimedia</p>
        </div>
      </footer>
    </main>
  );
}
