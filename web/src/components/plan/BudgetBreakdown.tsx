"use client";

import { useState } from "react";
import { budgetSplit, money, niceDate, shortMoney } from "@/lib/format";
import type { Itinerary } from "@/lib/types";

const SEGMENTS = [
  { key: "stay", label: "Stay", color: "var(--series-1)" },
  { key: "transport", label: "Transport", color: "var(--series-2)" },
  { key: "activities", label: "Activities", color: "var(--series-3)" },
  { key: "food", label: "Food", color: "var(--series-4)" },
] as const;

/**
 * One stacked bar (cost by bucket against the total budget) plus a per-day bar row.
 * Validated categorical slots 1-4 (dark); 2px surface gaps; legend + direct values; hover tooltips.
 */
export default function BudgetBreakdown({ it, budget, currency }: { it: Itinerary; budget: number; currency: string }) {
  const split = budgetSplit(it);
  const total = SEGMENTS.reduce((s, seg) => s + split[seg.key], 0);
  const scale = Math.max(budget, total);
  const [hover, setHover] = useState<string | null>(null);

  const perDay = it.days.map((d) => ({
    day: d.day,
    date: d.date,
    cost: d.activities.reduce((s, a) => s + a.est_cost, 0),
  }));
  const maxDay = Math.max(1, ...perDay.map((d) => d.cost));
  const over = total > budget;

  return (
    <div className="min-w-0 rounded-3xl border border-line bg-surface-1 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-semibold">Budget</h3>
        <p className="text-sm text-ink-2">
          <span className="font-semibold text-ink">{money(total, currency)}</span> of {money(budget, currency)}
          <span className={`ml-2 ${over ? "text-red-300" : "text-teal"}`}>
            {over ? `${money(total - budget, currency)} over` : `${money(budget - total, currency)} spare`}
          </span>
        </p>
      </div>

      {/* Stacked bar: track = full budget */}
      <div className="relative mt-4 flex h-4 w-full gap-[2px] overflow-hidden rounded-full bg-surface-2" role="img"
        aria-label={SEGMENTS.map((s) => `${s.label} ${money(split[s.key], currency)}`).join(", ")}>
        {SEGMENTS.filter((s) => split[s.key] > 0).map((s) => (
          <div key={s.key}
            onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)}
            className="h-full first:rounded-l-full transition-opacity"
            style={{
              width: `${(split[s.key] / scale) * 100}%`,
              background: s.color,
              opacity: hover && hover !== s.key ? 0.45 : 1,
            }} />
        ))}
        {over && <div className="absolute inset-y-0 w-[2px] bg-ink" style={{ left: `${(budget / scale) * 100}%` }} title="Your budget" />}
      </div>

      {/* Legend with direct values */}
      <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1.5">
        {SEGMENTS.map((s) => (
          <li key={s.key} onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)}
            className={`flex items-center gap-2 text-sm transition-opacity ${hover && hover !== s.key ? "opacity-50" : ""}`}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
            <span className="text-ink-2">{s.label}</span>
            <span className="ml-auto font-medium tabular-nums">{shortMoney(split[s.key], currency)}</span>
          </li>
        ))}
      </ul>

      {/* Per-day spend (excluding stay) */}
      <div className="mt-5">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Spend per day (excl. stay)</p>
        <div className="mt-2 flex h-16 items-end gap-1.5">
          {perDay.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              <span className="pointer-events-none absolute -top-7 z-10 whitespace-nowrap rounded-md bg-surface-2 px-2 py-0.5 text-xs opacity-0 shadow transition group-hover:opacity-100">
                Day {d.day}{d.date ? ` · ${niceDate(d.date)}` : ""}: {money(d.cost, currency)}
              </span>
              <div className="w-full max-w-10 rounded-t-[4px] bg-teal/70 transition group-hover:bg-teal"
                style={{ height: `${Math.max(4, (d.cost / maxDay) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5">
          {perDay.map((d) => <span key={d.day} className="flex-1 text-center text-[11px] text-ink-3">D{d.day}</span>)}
        </div>
      </div>
    </div>
  );
}
