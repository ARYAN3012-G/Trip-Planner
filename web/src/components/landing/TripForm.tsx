"use client";

import { CalendarDays, Coins, Gauge, MapPin, Sparkles, Users, X } from "lucide-react";
import { useState } from "react";
import type { GroupType, Pace, TripRequest } from "@/lib/types";

const GROUPS: GroupType[] = ["solo", "couple", "family", "friends"];
const PACES: { value: Pace; label: string; hint: string }[] = [
  { value: "relaxed", label: "Relaxed", hint: "2–3 stops a day" },
  { value: "balanced", label: "Balanced", hint: "3–4 stops a day" },
  { value: "packed", label: "Packed", hint: "see it all" },
];

function Field({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-ink-3">
        <Icon className="size-3.5" aria-hidden /> {label}
      </span>
      {children}
    </label>
  );
}

const input =
  "w-full rounded-xl border border-line bg-surface-2/70 px-3 py-2.5 text-[15px] text-ink outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/20";

export default function TripForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: TripRequest;
  onSubmit: (r: TripRequest) => void;
  onCancel: () => void;
}) {
  const [r, setR] = useState<TripRequest>(initial);
  const [interest, setInterest] = useState("");
  const set = <K extends keyof TripRequest>(k: K, v: TripRequest[K]) => setR((prev) => ({ ...prev, [k]: v }));

  const addInterest = () => {
    const v = interest.trim();
    if (v && !r.interests.includes(v) && r.interests.length < 12) set("interests", [...r.interests, v]);
    setInterest("");
  };

  return (
    <form
      className="glass rounded-3xl p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (r.destination.trim()) onSubmit({ ...r, destination: r.destination.trim() });
      }}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-teal">Here&apos;s what I understood</p>
          <p className="text-sm text-ink-2">Change anything, then plan.</p>
        </div>
        <button type="button" onClick={onCancel} className="rounded-full p-1.5 text-ink-3 hover:bg-white/5 hover:text-ink" aria-label="Start over">
          <X className="size-4" />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field icon={MapPin} label="Destination">
          <input className={input} value={r.destination} onChange={(e) => set("destination", e.target.value)} required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field icon={CalendarDays} label="Start">
            <input type="date" className={input} value={r.start_date} onChange={(e) => set("start_date", e.target.value)} required />
          </Field>
          <Field icon={CalendarDays} label="Days">
            <input type="number" min={1} max={14} className={input} value={r.days}
              onChange={(e) => set("days", Math.min(14, Math.max(1, Number(e.target.value) || 1)))} />
          </Field>
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field icon={Coins} label="Total budget">
            <input type="number" min={1} step={500} className={input} value={r.budget}
              onChange={(e) => set("budget", Math.max(1, Number(e.target.value) || 1))} />
          </Field>
          <Field icon={Coins} label="Currency">
            <input className={`${input} w-20 uppercase`} maxLength={3} value={r.currency}
              onChange={(e) => set("currency", e.target.value.toUpperCase())} />
          </Field>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Field icon={Users} label="People">
            <input type="number" min={1} max={20} className={`${input} w-20`} value={r.travelers}
              onChange={(e) => set("travelers", Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
          </Field>
          <Field icon={Users} label="Trip type">
            <select className={input} value={r.group_type} onChange={(e) => set("group_type", e.target.value as GroupType)}>
              {GROUPS.map((g) => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}
            </select>
          </Field>
        </div>
      </div>

      <div className="mt-4">
        <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-ink-3">
          <Gauge className="size-3.5" aria-hidden /> Pace
        </span>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Pace">
          {PACES.map((p) => (
            <button key={p.value} type="button" role="radio" aria-checked={r.pace === p.value}
              onClick={() => set("pace", p.value)}
              className={`rounded-xl border px-3 py-2 text-left transition ${r.pace === p.value
                ? "border-accent/60 bg-accent/10 text-ink"
                : "border-line bg-surface-2/50 text-ink-2 hover:border-white/20"}`}>
              <span className="block text-sm font-medium">{p.label}</span>
              <span className="block text-xs text-ink-3">{p.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-ink-3">
          <Sparkles className="size-3.5" aria-hidden /> Interests
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {r.interests.map((i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-full border border-teal/30 bg-teal/10 px-3 py-1 text-sm text-teal">
              {i}
              <button type="button" aria-label={`Remove ${i}`} onClick={() => set("interests", r.interests.filter((x) => x !== i))}>
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            className="min-w-32 flex-1 rounded-full border border-dashed border-line bg-transparent px-3 py-1 text-sm outline-none focus:border-teal/50"
            placeholder="+ add (e.g. street food)"
            value={interest}
            onChange={(e) => setInterest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addInterest();
              }
            }}
            onBlur={addInterest}
          />
        </div>
      </div>

      <button type="submit"
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-accent to-accent-strong px-6 py-3.5 text-base font-semibold text-[#1a1206] shadow-[0_10px_40px_-10px_rgb(245_177_76/0.6)] transition hover:brightness-110 active:scale-[0.99]">
        <Sparkles className="size-5" aria-hidden /> Plan my trip
      </button>
    </form>
  );
}
