/* eslint-disable @next/next/no-img-element -- Unsplash images are hotlinked as their API terms require */
import { budgetSplit, money, niceDate } from "@/lib/format";
import type { Photo, PlanResult, TripRequest } from "@/lib/types";
import { KIND_LABEL, summarizeChecks } from "./ChecksPanel";
import { verdict } from "./ScoreRing";

const CATS = [
  { key: "stay", label: "Stay" },
  { key: "transport", label: "Transport" },
  { key: "activities", label: "Activities & tickets" },
  { key: "food", label: "Food" },
] as const;

/**
 * A clean, printer-friendly version of the plan. Hidden on screen; it is the only thing printed,
 * so "Download PDF" (the browser's Save as PDF) gives a tidy document instead of a screenshot of the app.
 */
export default function PrintDocument({ request, result, photo }: { request: TripRequest; result: PlanResult; photo?: Photo }) {
  const it = result.itinerary;
  const split = budgetSplit(it);
  const total = CATS.reduce((s, c) => s + split[c.key], 0);
  const lastDay = it.days.at(-1)?.date;
  const firstDay = it.days[0]?.date ?? request.start_date;
  const { open, notes } = summarizeChecks(result.first_issues, result.issues);
  const cur = request.currency;

  return (
    <article className="print-only bg-white font-sans text-[10.5pt] leading-snug text-[#15161b]">
      {/* Cover */}
      <header className="border-b-2 border-[#15161b] pb-4">
        <div className="flex items-center justify-between text-[9pt] text-[#555]">
          <span className="font-display text-[13pt] font-bold text-[#15161b]">Trip<span className="text-[#e8502a]">Pilot</span></span>
          <span>Trip plan · checked against live weather, maps &amp; budget</span>
        </div>
        {photo && (
          <img src={photo.url} alt="" className="mt-3 h-44 w-full rounded-lg object-cover" />
        )}
        <h1 className="mt-4 font-display text-[24pt] font-bold leading-tight">{it.title}</h1>
        {it.summary && <p className="mt-1.5 text-[10.5pt] text-[#444]">{it.summary}</p>}
        <table className="mt-4 w-full border-collapse text-[9.5pt]">
          <tbody>
            <tr className="text-[8pt] uppercase tracking-wider text-[#666]">
              <td className="pb-0.5">Destination</td><td className="pb-0.5">Dates</td><td className="pb-0.5">Travellers</td>
              <td className="pb-0.5">Budget</td><td className="pb-0.5">Estimated cost</td><td className="pb-0.5">Quality</td>
            </tr>
            <tr className="font-semibold">
              <td>{request.destination}</td>
              <td>{niceDate(firstDay)}{lastDay && lastDay !== firstDay ? ` – ${niceDate(lastDay)}` : ""} · {it.days.length} {it.days.length === 1 ? "day" : "days"}</td>
              <td>{request.travelers} · {request.group_type}</td>
              <td>{money(request.budget, cur)}</td>
              <td>{money(total, cur)}</td>
              <td>{result.score}/100 · {verdict(result.score)}</td>
            </tr>
          </tbody>
        </table>
      </header>

      {/* Budget */}
      <section className="mt-5 break-inside-avoid">
        <h2 className="font-display text-[13pt] font-bold">Budget</h2>
        <table className="mt-2 w-full border-collapse text-[9.5pt]">
          <thead>
            <tr className="border-b border-[#ccc] text-left text-[8pt] uppercase tracking-wider text-[#666]">
              <th className="py-1 font-semibold">Item</th><th className="py-1 text-right font-semibold">Cost</th><th className="py-1 text-right font-semibold">Share</th>
            </tr>
          </thead>
          <tbody>
            {CATS.map((c) => (
              <tr key={c.key} className="border-b border-[#eee]">
                <td className="py-1">{c.label}</td>
                <td className="py-1 text-right tabular-nums">{money(split[c.key], cur)}</td>
                <td className="py-1 text-right tabular-nums text-[#666]">{total ? Math.round((split[c.key] / total) * 100) : 0}%</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-1">Total {total > request.budget ? `(${money(total - request.budget, cur)} over budget)` : `(${money(request.budget - total, cur)} to spare)`}</td>
              <td className="py-1 text-right tabular-nums">{money(total, cur)}</td><td />
            </tr>
          </tbody>
        </table>
      </section>

      {/* Days */}
      {it.days.map((d) => {
        const w = d.weather;
        const dayCost = d.activities.reduce((s, a) => s + a.est_cost, 0);
        return (
          <section key={d.day} className="mt-6">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#15161b] pb-1 [break-after:avoid]">
              <h2 className="font-display text-[13pt] font-bold">
                <span className="text-[#e8502a]">Day {d.day}</span>{d.date ? ` · ${niceDate(d.date)}` : ""}{d.theme ? ` — ${d.theme}` : ""}
              </h2>
              <p className="shrink-0 text-[9pt] text-[#555]">
                {w && w.temp_max != null ? `${Math.round(w.temp_max)}°/${Math.round(w.temp_min ?? w.temp_max)}°` : ""}
                {w && w.rain_prob != null ? ` · ${Math.round(w.rain_prob)}% rain` : ""}
                {w?.source === "last_year" ? " (typical)" : ""} · {money(dayCost, cur)}
              </p>
            </div>
            <table className="mt-1 w-full border-collapse text-[9.5pt]">
              <colgroup><col className="w-[16%]" /><col /><col className="w-[14%]" /></colgroup>
              <tbody>
                {d.activities.map((a, i) => (
                  <tr key={i} className="break-inside-avoid border-b border-[#eee] align-top">
                    <td className="py-1.5 pr-2 tabular-nums text-[#444]">
                      {a.start}–{a.end}
                      {i > 0 && a.travel_from_prev_min != null && <span className="block text-[8pt] text-[#888]">+{a.travel_from_prev_min} min travel</span>}
                    </td>
                    <td className="py-1.5 pr-2">
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-[9pt] text-[#555]">{a.place.name}{a.place.status === "not_found" ? " (not found on the map — check before you go)" : ""}</p>
                      {a.notes && <p className="mt-0.5 text-[9pt] text-[#444]">Tip: {a.notes}</p>}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{a.est_cost > 0 ? money(a.est_cost, cur) : "Free"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.rainy_day_backup && (
              <p className="mt-1.5 break-inside-avoid text-[9pt] text-[#444]"><span className="font-semibold">If it rains:</span> {d.rainy_day_backup}</p>
            )}
          </section>
        );
      })}

      {(open.length > 0 || notes.length > 0) && (
        <section className="mt-6 break-inside-avoid">
          <h2 className="font-display text-[13pt] font-bold">Good to know</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[9.5pt]">
            {[...open, ...notes].map((i, n) => (
              <li key={n}><span className="font-semibold">{KIND_LABEL[i.kind]}{i.day ? ` · Day ${i.day}` : ""}:</span> {i.message}</li>
            ))}
          </ul>
        </section>
      )}

      {it.tips.length > 0 && (
        <section className="mt-6 break-inside-avoid">
          <h2 className="font-display text-[13pt] font-bold">Local tips</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[9.5pt]">
            {it.tips.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </section>
      )}

      <footer className="mt-8 border-t border-[#ccc] pt-2 text-[8pt] text-[#777]">
        Made with TripPilot. Costs are estimates; check opening hours and book ahead. Map data © OpenStreetMap contributors ·
        Weather by Open-Meteo{photo ? ` · Cover photo by ${photo.author} on Unsplash` : ""}.
      </footer>
    </article>
  );
}
