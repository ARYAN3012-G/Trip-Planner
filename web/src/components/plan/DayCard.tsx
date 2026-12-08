"use client";

/* eslint-disable @next/next/no-img-element -- Wikimedia/Unsplash images are hotlinked as their terms require */
import {
  AlertTriangle, Bus, Car, CloudDrizzle, CloudRain, CloudSun, Coffee, ExternalLink, Footprints, Landmark,
  Lightbulb, MapPin, MapPinOff, Moon, ShoppingBag, Sun, Trees, Umbrella, UtensilsCrossed, Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { money, niceDate } from "@/lib/format";
import type { Activity, Category, Day, DayWeather, PlaceInfo } from "@/lib/types";
import type { StopRef } from "./TripMap";

const CATEGORY: Record<Category, { icon: typeof Landmark; label: string; tone: string }> = {
  sight: { icon: Landmark, label: "Sight", tone: "bg-sky-soft text-sky" },
  food: { icon: UtensilsCrossed, label: "Food", tone: "bg-amber-soft text-amber" },
  nature: { icon: Trees, label: "Nature", tone: "bg-teal-soft text-teal" },
  activity: { icon: Zap, label: "Activity", tone: "bg-accent-soft text-accent" },
  shopping: { icon: ShoppingBag, label: "Shopping", tone: "bg-accent-soft text-accent" },
  transport: { icon: Bus, label: "Transport", tone: "bg-surface-3 text-ink-2" },
  rest: { icon: Coffee, label: "Rest", tone: "bg-surface-3 text-ink-2" },
  nightlife: { icon: Moon, label: "Nightlife", tone: "bg-sky-soft text-sky" },
};

export function WeatherChip({ w }: { w: DayWeather }) {
  const rain = w.rain_prob ?? 0;
  const Icon = rain >= 60 ? CloudRain : rain >= 30 ? CloudDrizzle : /clear/i.test(w.summary) ? Sun : CloudSun;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs text-ink-2"
      title={w.source === "last_year" ? "Based on the same dates last year (no forecast yet)" : "Forecast"}>
      <Icon className={`size-4 ${rain >= 60 ? "text-sky" : "text-amber"}`} aria-hidden />
      {w.temp_max != null && <span className="font-semibold text-ink">{Math.round(w.temp_max)}°</span>}
      {w.temp_min != null && <span>/ {Math.round(w.temp_min)}°</span>}
      {w.rain_prob != null && <span>· {Math.round(w.rain_prob)}% rain</span>}
      {w.source === "last_year" && <span className="text-ink-3">· typical</span>}
    </span>
  );
}

function TravelGap({ minutes }: { minutes: number }) {
  const walk = minutes <= 12;
  const Icon = walk ? Footprints : Car;
  return (
    <div className="relative flex items-center gap-2 py-1.5 pl-[60px] text-xs font-medium text-ink-3 sm:pl-[68px]">
      <Icon className="size-3.5" aria-hidden /> {minutes} min {walk ? "walk / short ride" : "by road"}
    </div>
  );
}

function ActivityRow({
  a, info, currency, active, onClick,
}: { a: Activity; info?: PlaceInfo; currency: string; active: boolean; onClick: () => void }) {
  const cat = CATEGORY[a.category] ?? CATEGORY.sight;
  const located = a.place.lat != null && a.place.lon != null;
  return (
    <div className="relative flex gap-3 sm:gap-4">
      {/* Timeline node */}
      <div className="flex w-12 shrink-0 flex-col items-center sm:w-14">
        <span className={`relative z-10 grid size-11 place-items-center rounded-2xl border-2 border-surface-1 shadow-card ${cat.tone}`}>
          <cat.icon className="size-5" aria-label={cat.label} />
        </span>
        <span className="mt-1.5 text-[11px] font-semibold tabular-nums text-ink-3">{a.start}</span>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick())}
        aria-pressed={active}
        className={`group min-w-0 flex-1 cursor-pointer rounded-2xl border p-4 text-left transition ${active
          ? "border-accent/50 bg-accent-soft shadow-card" : "border-line bg-surface-1 hover:border-line-strong hover:shadow-card"}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium tabular-nums text-ink-3">{a.start} – {a.end} · {cat.label}{a.outdoor ? " · Outdoors" : ""}</p>
            <p className="mt-0.5 text-[15px] font-bold leading-snug sm:text-base">{a.title}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2">
              {located
                ? <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden />
                : <MapPinOff className="size-3.5 shrink-0 text-ink-3" aria-label="Not on the map" />}
              <span className="truncate">{a.place.name}</span>
            </p>
          </div>
          <p className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${a.est_cost > 0 ? "bg-surface-2 text-ink" : "bg-teal-soft text-teal"}`}>
            {a.est_cost > 0 ? money(a.est_cost, currency) : "Free"}
          </p>
        </div>
        {a.notes && (
          <p className="mt-2.5 flex gap-2 text-sm leading-relaxed text-ink-2">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden /> <span>{a.notes}</span>
          </p>
        )}
        {info && (
          <div className="mt-3 flex flex-col overflow-hidden rounded-xl border border-line bg-surface-2/50 sm:flex-row">
            {info.photo && (
              <img src={info.photo.thumb} alt={info.title} loading="lazy"
                className="h-36 w-full shrink-0 object-cover sm:h-auto sm:min-h-28 sm:w-40" />
            )}
            <div className="min-w-0 p-3">
              <p className="line-clamp-3 text-[13px] leading-relaxed text-ink-2">{info.extract}</p>
              <a href={info.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline">
                Read on Wikipedia <ExternalLink className="size-3" aria-hidden />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DayCard({
  day, currency, media, activeStop, onStop, flagged,
}: {
  day: Day;
  currency: string;
  media: Record<string, PlaceInfo>;
  activeStop: StopRef | null;
  onStop: (s: StopRef) => void;
  flagged: number;
}) {
  const dayCost = day.activities.reduce((s, a) => s + a.est_cost, 0);
  return (
    <motion.section
      id={`day-${day.day}`}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="scroll-mt-40"
      aria-labelledby={`day-${day.day}-title`}
    >
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ink font-display text-xl font-bold text-bg">{day.day}</span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Day {day.day}{day.date ? ` · ${niceDate(day.date)}` : ""}</p>
            <h3 id={`day-${day.day}-title`} className="text-xl font-bold leading-tight sm:text-2xl">{day.theme || `Day ${day.day}`}</h3>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {day.weather && <WeatherChip w={day.weather} />}
          <span className="rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs font-semibold tabular-nums">{money(dayCost, currency)}</span>
          {flagged > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-3 py-1.5 text-xs font-semibold text-amber">
              <AlertTriangle className="size-3.5" aria-hidden /> {flagged} note{flagged > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </header>

      <div className="relative">
        <span className="absolute bottom-8 left-6 top-6 w-0.5 rounded-full bg-line-strong sm:left-7" aria-hidden />
        {day.activities.map((a, i) => (
          <div key={`${i}-${a.title}`}>
            {i > 0 && (a.travel_from_prev_min != null ? <TravelGap minutes={a.travel_from_prev_min} /> : <div className="h-3" />)}
            <ActivityRow
              a={a}
              info={media[a.place.name]}
              currency={currency}
              active={activeStop?.day === day.day && activeStop.index === i}
              onClick={() => onStop({ day: day.day, index: i })}
            />
          </div>
        ))}
      </div>

      {day.rainy_day_backup && (
        <p className="ml-[60px] mt-4 flex items-start gap-2.5 rounded-2xl border border-sky/20 bg-sky-soft px-4 py-3 text-sm text-ink-2 sm:ml-[72px]">
          <Umbrella className="mt-0.5 size-4 shrink-0 text-sky" aria-hidden />
          <span><span className="font-semibold text-ink">If it rains: </span>{day.rainy_day_backup}</span>
        </p>
      )}
    </motion.section>
  );
}
