"use client";

/* eslint-disable @next/next/no-img-element -- Wikimedia/Unsplash images are hotlinked as their terms require */
import {
  Bus, Camera, Car, CloudDrizzle, CloudRain, CloudSun, Coffee, ExternalLink, Footprints, Landmark,
  MapPinOff, Moon, ShoppingBag, Sun, Trees, Umbrella, UtensilsCrossed, Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { money, niceDate } from "@/lib/format";
import type { Activity, Category, Day, DayWeather, PlaceInfo } from "@/lib/types";
import type { StopRef } from "./TripMap";

const CATEGORY: Record<Category, { icon: typeof Landmark; label: string }> = {
  sight: { icon: Landmark, label: "Sight" },
  food: { icon: UtensilsCrossed, label: "Food" },
  nature: { icon: Trees, label: "Nature" },
  activity: { icon: Zap, label: "Activity" },
  shopping: { icon: ShoppingBag, label: "Shopping" },
  transport: { icon: Bus, label: "Transport" },
  rest: { icon: Coffee, label: "Rest" },
  nightlife: { icon: Moon, label: "Nightlife" },
};

function WeatherChip({ w }: { w: DayWeather }) {
  const rain = w.rain_prob ?? 0;
  const Icon = rain >= 60 ? CloudRain : rain >= 30 ? CloudDrizzle : /clear/i.test(w.summary) ? Sun : CloudSun;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/70 px-2.5 py-1 text-xs text-ink-2"
      title={w.source === "last_year" ? "Based on the same dates last year (no forecast yet)" : "Forecast"}>
      <Icon className={`size-3.5 ${rain >= 60 ? "text-sky-300" : "text-accent"}`} aria-hidden />
      {w.temp_max != null && <span className="font-medium text-ink">{Math.round(w.temp_max)}°</span>}
      {w.temp_min != null && <span>/{Math.round(w.temp_min)}°</span>}
      {w.rain_prob != null && <span>· {Math.round(w.rain_prob)}% rain</span>}
      {w.source === "last_year" && <span className="text-ink-3">· typical</span>}
    </span>
  );
}

function TravelGap({ minutes }: { minutes: number }) {
  const Icon = minutes <= 12 ? Footprints : Car;
  return (
    <div className="flex items-center gap-2 py-1 pl-[54px] text-xs text-ink-3">
      <Icon className="size-3.5" aria-hidden /> {minutes} min {minutes <= 12 ? "walk / short ride" : "by road"}
    </div>
  );
}

function ActivityRow({
  a, info, currency, active, onClick,
}: { a: Activity; info?: PlaceInfo; currency: string; active: boolean; onClick: () => void }) {
  const cat = CATEGORY[a.category] ?? CATEGORY.sight;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick())}
      className={`group relative flex gap-3 rounded-2xl border p-3 text-left transition ${active
        ? "border-accent/40 bg-accent/[0.06]" : "border-transparent hover:border-line hover:bg-white/[0.02]"}`}
    >
      <div className="flex w-[42px] shrink-0 flex-col items-center pt-0.5">
        <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-ink-2 group-hover:text-accent">
          <cat.icon className="size-[18px]" aria-label={cat.label} />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs tabular-nums text-ink-3">{a.start} – {a.end}</p>
            <p className="font-medium leading-snug">{a.title}</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-ink-2">
              {a.place.status === "not_found" && <MapPinOff className="size-3.5 shrink-0 text-ink-3" aria-label="Not on the map" />}
              <span className="truncate">{a.place.name}</span>
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-sm font-medium tabular-nums">{a.est_cost > 0 ? money(a.est_cost, currency) : "Free"}</p>
            {a.outdoor && <p className="mt-0.5 text-[11px] text-ink-3">Outdoors</p>}
          </div>
        </div>
        {a.notes && <p className="mt-1.5 text-sm text-ink-2">💡 {a.notes}</p>}
        {info && (
          <div className="mt-3 flex gap-3 overflow-hidden rounded-xl border border-line bg-surface-2/50">
            {info.photo && (
              <img src={info.photo.thumb} alt={info.title} loading="lazy"
                className="h-24 w-32 shrink-0 object-cover sm:h-28 sm:w-40" />
            )}
            <div className="min-w-0 py-2 pr-3">
              <p className="line-clamp-3 text-[13px] leading-relaxed text-ink-2">{info.extract}</p>
              <a href={info.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                className="mt-1 inline-flex items-center gap-1 text-xs text-teal hover:underline">
                <Camera className="size-3" aria-hidden /> Wikipedia <ExternalLink className="size-3" aria-hidden />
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
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5 }}
      className="scroll-mt-28 rounded-3xl border border-line bg-surface-1/80 p-4 sm:p-5"
    >
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <p className="text-sm font-medium text-accent">Day {day.day}{day.date ? ` · ${niceDate(day.date)}` : ""}</p>
          <h3 className="font-display text-2xl font-semibold leading-tight">{day.theme || `Day ${day.day}`}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {day.weather && <WeatherChip w={day.weather} />}
          <span className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-2">{money(dayCost, currency)}</span>
          {flagged > 0 && (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200">
              {flagged} note{flagged > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </header>

      <div className="space-y-0.5">
        {day.activities.map((a, i) => (
          <div key={`${i}-${a.title}`}>
            {i > 0 && a.travel_from_prev_min != null && <TravelGap minutes={a.travel_from_prev_min} />}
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
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-sky-400/5 px-3 py-2 text-sm text-ink-2">
          <Umbrella className="mt-0.5 size-4 shrink-0 text-sky-300" aria-hidden />
          <span><span className="font-medium text-ink">If it rains:</span> {day.rainy_day_backup}</span>
        </p>
      )}
    </motion.section>
  );
}
