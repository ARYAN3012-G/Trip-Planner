"use client";

import { ArrowLeft, CalendarDays, Coins, Gauge, MapPin, Minus, Plus, Sparkles, Users, X } from "lucide-react";
import { useState } from "react";
import type { GroupType, Pace, TripRequest } from "@/lib/types";

const GROUPS: { value: GroupType; label: string; emoji: string }[] = [
  { value: "solo", label: "Solo", emoji: "🎒" },
  { value: "couple", label: "Couple", emoji: "💑" },
  { value: "family", label: "Family", emoji: "👨‍👩‍👧" },
  { value: "friends", label: "Friends", emoji: "🎉" },
];
const PACES: { value: Pace; label: string; hint: string }[] = [
  { value: "relaxed", label: "Relaxed", hint: "2–3 stops a day" },
  { value: "balanced", label: "Balanced", hint: "3–4 stops a day" },
  { value: "packed", label: "Packed", hint: "See it all" },
];

function Label({ icon: Icon, children }: { icon: typeof MapPin; children: React.ReactNode }) {
  return (
    <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-3">
      <Icon className="size-3.5" aria-hidden /> {children}
    </span>
  );
}

const input =
  "h-12 w-full rounded-2xl border border-line bg-surface-2/60 px-4 text-[15px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface-1 focus:ring-4 focus:ring-accent/10";

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  const btn = "grid size-9 place-items-center rounded-xl text-ink-2 transition hover:bg-surface-1 hover:text-ink disabled:opacity-30";
  return (
    <div className="flex h-12 items-center justify-between rounded-2xl border border-line bg-surface-2/60 px-1.5">
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label}`}>
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="text-[15px] font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label}`}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}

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
      className="card rounded-[28px] p-5 text-left shadow-pop sm:p-7"
      onSubmit={(e) => {
        e.preventDefault();
        if (r.destination.trim()) onSubmit({ ...r, destination: r.destination.trim() });
      }}
    >
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-2.5 py-1 text-xs font-semibold text-teal">
            <Sparkles className="size-3.5" aria-hidden /> Here&apos;s what I understood
          </p>
          <h2 className="mt-2 text-2xl font-bold">Check the details</h2>
          <p className="text-sm text-ink-2">Change anything you like, then plan.</p>
        </div>
        <button type="button" onClick={onCancel} className="grid size-9 place-items-center rounded-full text-ink-3 transition hover:bg-surface-2 hover:text-ink" aria-label="Start over">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <Label icon={MapPin}>Destination</Label>
          <input className={input} value={r.destination} onChange={(e) => set("destination", e.target.value)} required />
        </label>
        <label className="block">
          <Label icon={CalendarDays}>Start date</Label>
          <input type="date" className={input} value={r.start_date} onChange={(e) => set("start_date", e.target.value)} required />
        </label>
        <div>
          <Label icon={CalendarDays}>Days</Label>
          <Stepper value={r.days} min={1} max={14} onChange={(n) => set("days", n)} label="days" />
        </div>
        <div className="grid grid-cols-[1fr_92px] gap-3">
          <label className="block">
            <Label icon={Coins}>Total budget</Label>
            <input type="number" inputMode="numeric" min={1} step={500} className={input} value={r.budget}
              onChange={(e) => set("budget", Math.max(1, Number(e.target.value) || 1))} />
          </label>
          <label className="block">
            <Label icon={Coins}>Currency</Label>
            <input className={`${input} uppercase`} maxLength={3} value={r.currency}
              onChange={(e) => set("currency", e.target.value.toUpperCase())} />
          </label>
        </div>
        <div>
          <Label icon={Users}>Travellers</Label>
          <Stepper value={r.travelers} min={1} max={20} onChange={(n) => set("travelers", n)} label="travellers" />
        </div>
      </div>

      <fieldset className="mt-5">
        <legend className="contents"><Label icon={Users}>Who&apos;s going</Label></legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GROUPS.map((g) => (
            <button key={g.value} type="button" aria-pressed={r.group_type === g.value} onClick={() => set("group_type", g.value)}
              className={`flex h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-medium transition ${r.group_type === g.value
                ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface-2/40 text-ink-2 hover:border-line-strong"}`}>
              <span aria-hidden>{g.emoji}</span> {g.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="contents"><Label icon={Gauge}>Pace</Label></legend>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Pace">
          {PACES.map((p) => (
            <button key={p.value} type="button" role="radio" aria-checked={r.pace === p.value} onClick={() => set("pace", p.value)}
              className={`rounded-2xl border px-3 py-2.5 text-left transition ${r.pace === p.value
                ? "border-accent bg-accent-soft" : "border-line bg-surface-2/40 hover:border-line-strong"}`}>
              <span className="block text-sm font-semibold">{p.label}</span>
              <span className="block text-xs text-ink-3">{p.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-5">
        <Label icon={Sparkles}>Interests</Label>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface-2/40 p-2">
          {r.interests.map((i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-full bg-surface-1 px-3 py-1.5 text-sm font-medium shadow-card">
              {i}
              <button type="button" aria-label={`Remove ${i}`} className="text-ink-3 hover:text-danger"
                onClick={() => set("interests", r.interests.filter((x) => x !== i))}>
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          ))}
          <input
            className="h-8 min-w-36 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-ink-3"
            placeholder="Add an interest and press Enter"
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

      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={onCancel}
          className="flex h-[52px] items-center justify-center gap-2 rounded-full border border-line px-6 font-semibold text-ink-2 transition hover:bg-surface-2 hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> Back
        </button>
        <button type="submit"
          className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#e2552b] to-[#c23a1b] px-6 text-base font-bold text-white shadow-[0_14px_30px_-12px_rgb(232_80_42/0.8)] transition hover:brightness-105 active:scale-[0.99]">
          <Sparkles className="size-5" aria-hidden /> Plan my trip
        </button>
      </div>
    </form>
  );
}
