"use client";

/* eslint-disable @next/next/no-img-element -- Unsplash images are hotlinked as their API terms require */
import { ArrowUpRight } from "lucide-react";
import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { destinationPhotos } from "@/lib/api";
import type { Photo } from "@/lib/types";
import { PROMPT_EVENT } from "./PromptBox";
import Reveal from "./Reveal";

const PLACES = [
  { name: "Kochi", q: "Kochi Kerala", tag: "Backwaters & spice", prompt: "4 days in Kochi and Alleppey, ₹35k, 2 friends, food and backwaters", tint: "from-[#0b8f7d] to-[#0b5f6d]" },
  { name: "Jaipur", q: "Jaipur", tag: "Forts & bazaars", prompt: "3 days in Jaipur with my parents, relaxed, forts and local food", tint: "from-[#e8502a] to-[#b3361b]" },
  { name: "Goa", q: "Goa beach", tag: "Beaches & nightlife", prompt: "4 days in Goa with friends, ₹30k, beaches and nightlife", tint: "from-[#2b8be0] to-[#1d5fb0]" },
  { name: "Manali", q: "Manali", tag: "Snow & cafés", prompt: "4 days in Manali for a couple, ₹35k, snow and cafés", tint: "from-[#5b6bd6] to-[#3a3f9e]" },
  { name: "Udaipur", q: "Udaipur", tag: "Lakes & palaces", prompt: "3 days in Udaipur for a couple, ₹40k, lakes, palaces and sunsets", tint: "from-[#c28100] to-[#9a5b00]" },
  { name: "Varanasi", q: "Varanasi ghats", tag: "Ghats & rituals", prompt: "2 days in Varanasi solo, ₹12k, ghats, temples and street food", tint: "from-[#d9662a] to-[#a3471a]" },
  { name: "Bali", q: "Bali", tag: "Temples & surf", prompt: "A week in Bali on a ₹1.2L budget, surfing and temples", tint: "from-[#0a8f5a] to-[#06663f]" },
  { name: "Tokyo", q: "Tokyo", tag: "Neon & noodles", prompt: "5 days in Tokyo, ₹2L for two, food, anime and temples", tint: "from-[#d6336c] to-[#a01f4f]" },
  { name: "Paris", q: "Paris", tag: "Art & cafés", prompt: "4 days in Paris for a couple, art, cafés and walks", tint: "from-[#6a4ce2] to-[#4a32a8]" },
  { name: "Dubai", q: "Dubai skyline", tag: "Desert & skyline", prompt: "3 days in Dubai with family, desert safari and skyline", tint: "from-[#c98a12] to-[#8f5f06]" },
];

function Card({ place, photo }: { place: (typeof PLACES)[number]; photo?: Photo | null }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent(PROMPT_EVENT, { detail: place.prompt }))}
      className={`group relative h-72 w-56 shrink-0 overflow-hidden rounded-[22px] bg-gradient-to-br text-left shadow-card transition duration-500 hover:-translate-y-1.5 hover:shadow-pop sm:h-80 sm:w-64 ${place.tint}`}
      aria-label={`Plan a trip to ${place.name}`}
    >
      {photo && (
        <img src={photo.url.replace(/([?&])w=\d+/, "$1w=640")} alt={photo.alt}
          className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
      <span className="absolute right-3 top-3 grid size-9 translate-y-1 place-items-center rounded-full bg-white/90 text-[#15161b] opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
        <ArrowUpRight className="size-4" aria-hidden />
      </span>
      <span className="absolute inset-x-0 bottom-0 p-4 text-white">
        <span className="block text-xs font-medium text-white/75">{place.tag}</span>
        <span className="block font-display text-2xl font-bold">{place.name}</span>
        <span className="mt-1 block text-xs text-white/70 opacity-0 transition group-hover:opacity-100">Tap to plan this trip →</span>
      </span>
    </button>
  );
}

/** A slowly scrolling strip of destinations; tapping one fills the prompt above. */
export default function Destinations() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, margin: "200px" });
  const [photos, setPhotos] = useState<Record<string, Photo | null>>({});

  useEffect(() => {
    if (!seen) return;
    for (const p of PLACES) {
      destinationPhotos(p.q, 1).then((ph) => setPhotos((prev) => ({ ...prev, [p.name]: ph[0] ?? null })));
    }
  }, [seen]);

  return (
    <section id="destinations" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">Get inspired</p>
            <h2 className="mt-3 max-w-xl text-4xl font-bold leading-[1.05] sm:text-5xl">Where will you go next?</h2>
          </div>
          <p className="max-w-sm text-ink-2">Tap a destination to start with a ready-made request. Change anything before planning.</p>
        </Reveal>
      </div>
      <div ref={box} className="group/marquee relative mt-10 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
        <div className="flex w-max animate-marquee gap-4 px-2 group-hover/marquee:[animation-play-state:paused]">
          {[...PLACES, ...PLACES].map((p, i) => (
            <div key={`${p.name}-${i}`} aria-hidden={i >= PLACES.length ? true : undefined} inert={i >= PLACES.length ? true : undefined}>
              <Card place={p} photo={photos[p.name]} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
