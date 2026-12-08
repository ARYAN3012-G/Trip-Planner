import { CalendarX2, Car, CheckCircle2, CloudRain, CloudSun, MapPin, Wallet, Wrench } from "lucide-react";

/** An endless, slowly scrolling feed of the kinds of checks the agent runs (illustrative examples). */
const ITEMS = [
  { icon: CloudSun, tone: "text-amber bg-amber-soft", place: "Goa", text: "Beach day on Fri · 8% rain", ok: true },
  { icon: Car, tone: "text-accent bg-accent-soft", place: "Jaipur", text: "Amber Fort → Jal Mahal · 14 min", ok: true },
  { icon: Wallet, tone: "text-teal bg-teal-soft", place: "Kochi", text: "₹22,800 of ₹30,000 budget", ok: true },
  { icon: CloudRain, tone: "text-sky bg-sky-soft", place: "Munnar", text: "Rain at 4 pm → tea museum instead", ok: false },
  { icon: MapPin, tone: "text-accent bg-accent-soft", place: "Tokyo", text: "16 of 16 stops found on the map", ok: true },
  { icon: CalendarX2, tone: "text-amber bg-amber-soft", place: "Varanasi", text: "Diwali on Day 2 · ghats get busy", ok: false },
  { icon: Car, tone: "text-accent bg-accent-soft", place: "Bali", text: "Ubud → Uluwatu too far · day reordered", ok: false },
  { icon: Wallet, tone: "text-teal bg-teal-soft", place: "Manali", text: "Over by ₹4k → cheaper stay picked", ok: false },
  { icon: CloudSun, tone: "text-amber bg-amber-soft", place: "Paris", text: "Louvre on the rainy morning", ok: true },
  { icon: MapPin, tone: "text-accent bg-accent-soft", place: "Udaipur", text: "Sunset boat at Lake Pichola · 6 pm", ok: true },
];

function Row({ item }: { item: (typeof ITEMS)[number] }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line bg-surface-1 p-3 shadow-card">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${item.tone}`}><item.icon className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink-3">{item.place}</p>
        <p className="truncate text-sm font-semibold">{item.text}</p>
      </div>
      {item.ok
        ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-soft px-2.5 py-1 text-xs font-semibold text-teal"><CheckCircle2 className="size-3.5" aria-hidden />OK</span>
        : <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-amber"><Wrench className="size-3.5" aria-hidden />Fixed</span>}
    </li>
  );
}

export default function LiveChecks() {
  return (
    <div className="relative h-[420px] overflow-hidden [mask-image:linear-gradient(180deg,transparent,#000_14%,#000_86%,transparent)]" aria-label="Examples of checks TripPilot runs">
      <ul className="flex animate-marquee-y flex-col gap-3 hover:[animation-play-state:paused]">
        {[...ITEMS, ...ITEMS].map((it, i) => <Row key={i} item={it} />)}
      </ul>
    </div>
  );
}
