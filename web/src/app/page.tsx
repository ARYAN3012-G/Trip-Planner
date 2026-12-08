import { ArrowUp, CloudSun, Globe2, Map, Route } from "lucide-react";
import Link from "next/link";
import Destinations from "@/components/landing/Destinations";
import Features from "@/components/landing/Features";
import Hero from "@/components/landing/Hero";
import HowItWorks from "@/components/landing/HowItWorks";
import LiveChecks from "@/components/landing/LiveChecks";
import ProductPreview from "@/components/landing/ProductPreview";
import Reveal from "@/components/landing/Reveal";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

const FACTS = [
  { icon: Map, value: "Worldwide", label: "map data from OpenStreetMap" },
  { icon: CloudSun, value: "16-day", label: "live weather forecasts" },
  { icon: Route, value: "Real roads", label: "travel times between stops" },
  { icon: Globe2, value: "Free", label: "to plan, no sign-up needed" },
];

export default function Home() {
  return (
    <div className="wash">
      <SiteHeader />
      <main>
        <Hero />

        {/* A finished plan, assembling itself */}
        <section className="relative px-4 pb-10 pt-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto mb-10 max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">See it in action</p>
            <h2 className="mt-3 text-4xl font-bold leading-[1.05] sm:text-5xl">
              Every day, <span className="font-serif font-normal italic text-gradient">mapped</span> and timed.
            </h2>
          </Reveal>
          <ProductPreview />
        </section>

        <Destinations />
        <HowItWorks />
        <Features />

        {/* Live checks feed */}
        <section className="px-4 pb-20 sm:px-6 sm:pb-28 lg:px-8">
          <div className="relative mx-auto grid max-w-7xl items-center gap-6 overflow-hidden rounded-[32px] border border-line bg-surface-1 p-6 shadow-card sm:p-10 lg:grid-cols-2 lg:gap-12 lg:p-14">
            <div className="absolute -right-24 -top-24 size-72 rounded-full bg-accent/10 blur-3xl" aria-hidden />
            <Reveal>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">Anywhere you want to go</p>
              <h2 className="mt-3 text-4xl font-bold leading-[1.05] sm:text-5xl">
                Plan anywhere. <span className="font-serif font-normal italic text-gradient">Checked</span> everywhere.
              </h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-2">
                From a weekend in Jaipur to a week in Tokyo, every plan is checked with the same free, live data — and
                fixed when something doesn&apos;t add up.
              </p>
              <dl className="mt-8 grid grid-cols-2 gap-3">
                {FACTS.map((f) => (
                  <div key={f.value} className="rounded-2xl border border-line bg-surface-2/50 p-4">
                    <f.icon className="size-5 text-accent" aria-hidden />
                    <dt className="mt-3 font-display text-xl font-bold">{f.value}</dt>
                    <dd className="text-sm text-ink-2">{f.label}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
            <Reveal delay={0.1} className="relative mx-auto w-full max-w-[520px]">
              <LiveChecks />
            </Reveal>
          </div>
        </section>

        {/* Closing call to action */}
        <section className="px-4 pb-24 sm:px-6 lg:px-8">
          <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-[#15161b] px-6 py-14 text-center text-white sm:px-12 sm:py-20 dark:bg-[#1c1f27]">
            <div className="absolute -left-20 -top-20 size-80 rounded-full bg-[#e8502a]/40 blur-[100px]" aria-hidden />
            <div className="absolute -bottom-24 -right-16 size-80 rounded-full bg-[#0b8f7d]/40 blur-[100px]" aria-hidden />
            <h2 className="relative text-4xl font-bold leading-[1.05] sm:text-6xl">
              Where to <span className="font-serif font-normal italic">next?</span>
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/75">Describe your trip in one sentence. A checked plan is about two minutes away.</p>
            <Link href="/#plan"
              className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 font-semibold text-[#15161b] transition hover:scale-[1.03]">
              Start planning <ArrowUp className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
