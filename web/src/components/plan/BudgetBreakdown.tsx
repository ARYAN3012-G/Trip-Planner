"use client";

import { Wallet } from "lucide-react";
import { useState } from "react";
import { budgetSplit, money, niceDate, shortMoney } from "@/lib/format";
import type { Itinerary } from "@/lib/types";

export const SEGMENTS = [
  { key: "stay", label: "Stay", color: "var(--series-1)" },
  { key: "transport", label: "Transport", color: "var(--series-2)" },
  { key: "activities", label: "Activities", color: "var(--series-3)" },
  { key: "food", label: "Food", color: "var(--series-4)" },
] as const;

/**
 * One stacked bar (cost by bucket against the total budget) plus a per-day bar row.
 * Validated categorical slots 1-4 per theme; 2px surface gaps; legend with values; hover tooltips; table fallback.
 */
export default function BudgetBreakdown({ it, budget, currency }: { it: Itinerary; budget: number; currency: string }) {
  const split = budgetSplit(it);
  const total = SEGMENTS.reduce((s, seg) => s + split[seg.key], 0);
  const scale = Math.max(budget, total, 1);
  const [hover, setHover] = useState<string | null>(null);

  const perDay = it.days.map((d) => ({
    day: d.day,
    date: d.date,
    cost: d.activities.reduce((s, a) => s + a.est_cost, 0),
  }));
  const maxDay = Math.max(1, ...perDay.map((d) => d.cost));
  const over = total > budget;
  const usedPct = Math.round((total / Math.max(budget, 1)) * 100);

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-accent-soft text-accent"><Wallet className="size-5" aria-hidden /></span>
          <div>
            <h3 className="text-lg font-bold">Budget</h3>
            <p className="text-sm text-ink-2">Estimated for the whole group</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold tabular-nums">{money(total, currency)}</p>
          <p className="text-sm text-ink-2">of {money(budget, currency)} · {usedPct}% used</p>
        </div>
      </div>

      <p className={`mt-4 inline-flex rounded-full px-3 py-1 text-sm font-semibold ${over ? "bg-danger-soft text-danger" : "bg-teal-soft text-teal"}`}>
        {over ? `${money(total - budget, currency)} over budget` : `${money(budget - total, currency)} to spare`}
      </p>

      {/* Stacked bar: track = full budget */}
      <div className="relative mt-5 flex h-5 w-full gap-[2px] overflow-hidden rounded-full bg-surface-2" role="img"
        aria-label={SEGMENTS.map((s) => `${s.label} ${money(split[s.key], currency)}`).join(", ")}>
        {SEGMENTS.filter((s) => split[s.key] > 0).map((s) => (
          <div key={s.key} title={`${s.label}: ${money(split[s.key], currency)}`}
            onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)}
            className="h-full transition-opacity first:rounded-l-full"
            style={{ width: `${(split[s.key] / scale) * 100}%`, background: s.color, opacity: hover && hover !== s.key ? 0.4 : 1 }} />
        ))}
        {over && <div className="absolute inset-y-0 w-[3px] bg-ink" style={{ left: `${(budget / scale) * 100}%` }} title="Your budget" />}
      </div>

      {/* Legend with values */}
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {SEGMENTS.map((s) => (
          <li key={s.key} onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)}
            className={`flex items-center gap-2.5 rounded-2xl bg-surface-2/60 px-3 py-2.5 text-sm transition-opacity ${hover && hover !== s.key ? "opacity-50" : ""}`}>
            <span className="size-3 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
            <span className="text-ink-2">{s.label}</span>
            <span className="ml-auto font-semibold tabular-nums">{shortMoney(split[s.key], currency)}</span>
          </li>
        ))}
      </ul>

      {/* Per-day spend (excluding stay) */}
      <div className="mt-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">Spend per day <span className="normal-case tracking-normal">(excluding stay)</span></p>
        <div className="mt-8 flex h-28 items-end gap-2">
          {perDay.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              <span className="pointer-events-none absolute -top-7 z-10 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs font-medium text-bg opacity-0 shadow-pop transition group-hover:opacity-100">
                Day {d.day}{d.date ? ` · ${niceDate(d.date)}` : ""}: {money(d.cost, currency)}
              </span>
              <span className="mb-1 text-[11px] font-semibold tabular-nums text-ink-2">{shortMoney(d.cost, currency)}</span>
              <div className="w-full max-w-12 rounded-t-[4px] bg-teal transition group-hover:brightness-110"
                style={{ height: `${Math.max(4, (d.cost / maxDay) * 78)}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2 border-t border-line-strong pt-1.5">
          {perDay.map((d) => <span key={d.day} className="flex-1 text-center text-xs font-medium text-ink-3">Day {d.day}</span>)}
        </div>
      </div>

      <details className="mt-5 text-sm">
        <summary className="cursor-pointer font-medium text-ink-2 hover:text-ink">Show as a table</summary>
        <table className="mt-3 w-full text-left">
          <thead className="text-xs uppercase tracking-wider text-ink-3"><tr><th className="py-1.5 font-semibold">Item</th><th className="py-1.5 text-right font-semibold">Cost</th></tr></thead>
          <tbody className="divide-y divide-line">
            {SEGMENTS.map((s) => <tr key={s.key}><td className="py-2">{s.label}</td><td className="py-2 text-right tabular-nums">{money(split[s.key], currency)}</td></tr>)}
            <tr className="font-semibold"><td className="py-2">Total</td><td className="py-2 text-right tabular-nums">{money(total, currency)}</td></tr>
          </tbody>
        </table>
      </details>
    </div>
  );
}
