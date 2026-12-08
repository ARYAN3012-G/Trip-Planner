import type { PlanResult } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** iCalendar text escaping (RFC 5545 §3.3.11). */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Fold lines longer than 75 octets (approximated by characters). */
const fold = (line: string) => line.match(/.{1,74}/g)?.join("\r\n ") ?? line;

function stamp(date: string, hhmm: string): string {
  const [y, m, d] = date.split("-");
  const [hh, mm] = hhmm.split(":");
  return `${y}${m}${d}T${pad(Number(hh))}${pad(Number(mm))}00`; // floating local time at the destination
}

/** One calendar event per planned stop, in the destination's local time. */
export function planToIcs(plan: PlanResult): string {
  const now = new Date();
  const dtstamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TripPilot//Trip plan//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${esc(plan.itinerary.title)}`,
  ];
  for (const day of plan.itinerary.days) {
    const date = day.date;
    if (!date) continue;
    day.activities.forEach((a, i) => {
      if (!/^\d{2}:\d{2}$/.test(a.start) || !/^\d{2}:\d{2}$/.test(a.end)) return;
      const geo = a.place.lat != null && a.place.lon != null ? `GEO:${a.place.lat.toFixed(5)};${a.place.lon.toFixed(5)}` : null;
      lines.push(
        "BEGIN:VEVENT",
        `UID:${date}-${i}-${a.start.replace(":", "")}@trippilot`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART:${stamp(date, a.start)}`,
        `DTEND:${stamp(date, a.end)}`,
        fold(`SUMMARY:${esc(a.title)}`),
        fold(`LOCATION:${esc(a.place.name)}`),
        fold(`DESCRIPTION:${esc([`Day ${day.day}: ${day.theme}`, a.notes].filter(Boolean).join("\n"))}`),
        ...(geo ? [geo] : []),
        "END:VEVENT",
      );
    });
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export function downloadIcs(plan: PlanResult) {
  const blob = new Blob([planToIcs(plan)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${plan.itinerary.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "trip"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
