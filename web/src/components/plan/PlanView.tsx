"use client";

/* eslint-disable @next/next/no-img-element -- Unsplash images are hotlinked as their API terms require */
import {
  CalendarDays, CalendarPlus, Check, FileDown, Gauge, Lightbulb, Link2, List, Loader2, Map as MapIcon, MapPin, MoreHorizontal,
  Plus, RotateCcw, ShieldCheck, Sparkles, Users, Wallet,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AccountButton from "@/components/auth/AccountButton";
import Logo from "@/components/Logo";
import { ThemeToggle } from "@/components/theme";
import { ApiError, destinationPhotos, placesMedia, streamPlan } from "@/lib/api";
import { downloadIcs } from "@/lib/calendar";
import { addDays, budgetSplit, money, niceDate, requestToParams } from "@/lib/format";
import { takePendingSave } from "@/lib/trips";
import type { Photo, PlaceInfo, PlanResult, Step, TripRequest } from "@/lib/types";
import AgentSteps, { stepProgress } from "./AgentSteps";
import BudgetBreakdown from "./BudgetBreakdown";
import ChecksPanel, { CHECKS, summarizeChecks } from "./ChecksPanel";
import DayCard from "./DayCard";
import PrintDocument from "./PrintDocument";
import SaveButton from "./SaveButton";
import ScoreRing, { verdict } from "./ScoreRing";
import TripMap, { type StopRef } from "./TripMap";

type Status = "planning" | "done" | "error";
type Tab = "itinerary" | "budget" | "checks" | "tips";
const EASE = [0.22, 1, 0.36, 1] as const;

function Credit({ photo, className = "" }: { photo: Photo; className?: string }) {
  return (
    <p className={`text-[11px] text-white/75 ${className}`}>
      Photo by{" "}
      <a href={photo.author_url} target="_blank" rel="noreferrer" className="underline hover:text-white">{photo.author}</a>{" "}
      on{" "}
      <a href={photo.source_url} target="_blank" rel="noreferrer" className="underline hover:text-white">Unsplash</a>
    </p>
  );
}

function useElapsed(running: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t0 = Date.now();
    const id = setInterval(() => setS(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [running]);
  return s;
}

/** Replay a saved run from /public/examples so the page can be shown without waiting for the agent. */
async function replayExample(name: string, onStep: (s: Step) => void): Promise<PlanResult> {
  const res = await fetch(`/examples/${encodeURIComponent(name)}.json`);
  if (!res.ok) throw new ApiError(`Example "${name}" not found`);
  const plan = (await res.json()) as PlanResult;
  for (const s of plan.steps) {
    await new Promise((r) => setTimeout(r, 450));
    onStep(s);
  }
  return plan;
}

/** "More" menu: calendar, PDF, new trip, theme. */
function MoreMenu({ onCalendar, onPdf, busy }: { onCalendar: () => void; onPdf: () => void; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink-2 transition hover:bg-surface-2 hover:text-ink";
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="More actions"
        className="grid size-10 place-items-center rounded-full border border-line bg-surface-1 text-ink-2 transition hover:text-ink hover:shadow-card">
        {busy ? <Loader2 className="size-5 animate-spin text-accent" aria-hidden /> : <MoreHorizontal className="size-5" aria-hidden />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 z-50 w-60 origin-top-right rounded-2xl border border-line bg-surface-1 p-1.5 shadow-pop">
            <button role="menuitem" className={item} onClick={() => { setOpen(false); onPdf(); }}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileDown className="size-4" aria-hidden />}
              {busy ? "Making your PDF…" : "Download PDF"}
            </button>
            <button role="menuitem" className={item} onClick={() => { setOpen(false); onCalendar(); }}>
              <CalendarPlus className="size-4" aria-hidden /> Add to calendar
            </button>
            <Link role="menuitem" href="/" className={item} onClick={() => setOpen(false)}>
              <Plus className="size-4" aria-hidden /> Plan a new trip
            </Link>
            <div className="my-1 h-px bg-line" />
            <div className="flex items-center justify-between px-3 py-1.5 text-sm font-medium text-ink-2">
              Theme <ThemeToggle className="size-9" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub, children }: {
  icon: typeof Wallet; label: string; value?: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <div className="card flex min-w-0 items-center gap-3 p-3.5 sm:p-4">
      {children ?? (
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink-2"><Icon className="size-5" aria-hidden /></span>
      )}
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{label}</p>
        {value != null && <p className="truncate font-display text-lg font-bold leading-tight tabular-nums sm:text-xl">{value}</p>}
        {sub != null && <p className="line-clamp-2 text-xs text-ink-2">{sub}</p>}
      </div>
    </div>
  );
}

interface PlanViewProps {
  request: TripRequest;
  /** Replay a bundled example run instead of planning. */
  example?: string;
  /** A plan the user saved earlier: shown as-is, never re-planned. */
  saved?: { id: string; result: PlanResult };
}

export default function PlanView({ request, example, saved }: PlanViewProps) {
  const [status, setStatus] = useState<Status>("planning");
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [media, setMedia] = useState<Record<string, PlaceInfo>>({});
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [activeStop, setActiveStop] = useState<StopRef | null>(null);
  const [copied, setCopied] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [savedId, setSavedId] = useState<string | null>(saved?.id ?? null);
  const [autoSave, setAutoSave] = useState(false);
  const [tab, setTab] = useState<Tab>("itinerary");
  const [mapOpen, setMapOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const started = useRef<string | null>(null);
  const elapsed = useElapsed(status === "planning");
  const key = useMemo(() => JSON.stringify(request), [request]);

  // Start planning once per request (also guards React's dev double-effect).
  useEffect(() => {
    const runKey = `${key}#${attempt}`;
    if (started.current === runKey) return;
    started.current = runKey;
    setStatus("planning");
    setSteps([]);
    setResult(null);
    setError(null);
    destinationPhotos(request.destination, 5).then(setPhotos);
    const onStep = (s: Step) => setSteps((prev) => [...prev, s]);
    // A saved plan, or one kept while the user signed in to save it, is shown without planning again.
    const kept = saved ? null : takePendingSave(key);
    const ready = saved?.result ?? kept;
    (ready ? Promise.resolve(ready) : example ? replayExample(example, onStep) : streamPlan(request, { onStep }))
      .then((res) => {
        if (ready) setSteps(ready.steps);
        if (kept) setAutoSave(true);
        setResult(res);
        setStatus("done");
        const places = res.itinerary.days.flatMap((d) => d.activities.map((a) => a.place))
          .filter((p) => p.lat != null && p.lon != null)
          .map(({ name, lat, lon }) => ({ name, lat, lon }));
        placesMedia(request.destination, places).then(setMedia);
      })
      .catch((e: unknown) => {
        setError(e instanceof ApiError || e instanceof Error ? e.message : "Planning failed");
        setStatus("error");
      });
  }, [key, attempt, request, example, saved]);

  useEffect(() => {
    const name = result?.itinerary.title ?? `${request.days} days in ${request.destination}`;
    document.title = `${name} · TripPilot`;
  }, [result, request.days, request.destination]);

  // Keep the selected day in sync with scrolling through the itinerary.
  useEffect(() => {
    if (!result || tab !== "itinerary") return;
    const sections = result.itinerary.days.map((d) => document.getElementById(`day-${d.day}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setSelectedDay(Number(top.target.id.replace("day-", "")));
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [result, tab]);

  // Lock page scroll behind the full-screen phone map.
  useEffect(() => {
    document.body.style.overflow = mapOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mapOpen]);

  const goToDay = useCallback((day: number | null) => {
    setTab("itinerary");
    setSelectedDay(day);
    setActiveStop(null);
    requestAnimationFrame(() => {
      if (day != null) document.getElementById(`day-${day}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      else document.getElementById("plan-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  const pickStop = useCallback((s: StopRef) => {
    setActiveStop(s);
    setSelectedDay(s.day);
  }, []);

  const pickStopOnMap = useCallback((s: StopRef) => {
    pickStop(s);
    setTab("itinerary");
  }, [pickStop]);

  const copyLink = async () => {
    try {
      // Saved trips are private, so share the plan's settings instead: the link plans it afresh.
      const url = saved ? `${window.location.origin}/plan?${requestToParams(request)}` : window.location.href;
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: result?.itinerary.title ?? "My TripPilot plan", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* share cancelled or clipboard blocked */
    }
  };

  const hero = photos[0];

  // A real PDF file, made in the browser; the print dialog is only the fallback if that fails.
  const downloadPdf = async () => {
    if (!result || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { downloadTripPdf } = await import("./TripPdf");
      await downloadTripPdf({ request, result, photo: hero });
    } catch {
      window.print();
    } finally {
      setPdfBusy(false);
    }
  };

  const it = result?.itinerary;
  const flaggedByDay = (day: number) => (result?.issues ?? []).filter((i) => i.day === day && i.severity !== "info").length;
  const endDate = addDays(request.start_date, request.days - 1);
  const done = status === "done" && result && it;

  const header = (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-3 sm:px-5">
        <Logo compact />
        {done && (
          <div className="hidden min-w-0 items-center gap-3 border-l border-line pl-4 md:flex">
            <p className="truncate font-display text-[15px] font-bold">{it.title}</p>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {done ? (
            <>
              <SaveButton request={request} result={result} planKey={key} savedId={savedId} onSaved={setSavedId} autoSave={autoSave} />
              <button onClick={copyLink} aria-label="Share"
                className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface-1 px-3 text-sm font-semibold text-ink-2 transition hover:text-ink hover:shadow-card sm:px-4">
                {copied ? <Check className="size-4 text-teal" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
                <span className="hidden sm:inline">{copied ? "Link copied" : "Share"}</span>
              </button>
              <MoreMenu onCalendar={() => downloadIcs(result)} onPdf={downloadPdf} busy={pdfBusy} />
            </>
          ) : (
            <ThemeToggle />
          )}
          <AccountButton />
        </div>
      </div>
    </header>
  );

  if (!done) {
    const pct = status === "error" ? 100 : stepProgress(steps);
    return (
      <div className="min-h-dvh">
        {header}
        <div className="fixed inset-0 -z-10 overflow-hidden" aria-hidden>
          <AnimatePresence>
            {hero && (
              <motion.img key={hero.url} src={hero.url} alt="" initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1.02 }}
                transition={{ duration: 2.4, ease: EASE }} className="h-full w-full object-cover" style={{ backgroundColor: hero.color ?? undefined }} />
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-b from-bg/70 via-bg/80 to-bg backdrop-blur-[2px]" />
        </div>

        <main className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-2xl flex-col justify-center px-4 py-10 sm:px-6">
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className={`inline-flex items-center gap-2 self-start rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${status === "error"
              ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent"}`}>
            {status === "error" ? "Something went wrong" : example ? "Example · replaying a real run" : (
              <><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-accent" /></span>Planning your trip</>
            )}
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, ease: EASE, duration: 0.6 }}
            className="mt-4 text-4xl font-bold leading-[1.05] sm:text-6xl">
            {request.days} {request.days === 1 ? "day" : "days"} in{" "}
            <span className="font-serif font-normal italic text-gradient">{request.destination}</span>
          </motion.h1>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mt-4 flex flex-wrap gap-2 text-sm">
            {[
              { i: CalendarDays, t: `${niceDate(request.start_date)} – ${niceDate(endDate)}` },
              { i: Users, t: `${request.travelers} · ${request.group_type}` },
              { i: Wallet, t: money(request.budget, request.currency) },
              { i: Gauge, t: request.pace },
            ].map((x) => (
              <span key={x.t} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1/80 px-3 py-1.5 font-medium capitalize text-ink-2 backdrop-blur">
                <x.i className="size-4" aria-hidden /> {x.t}
              </span>
            ))}
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6, ease: EASE }}
            className="card mt-8 overflow-hidden p-0 shadow-pop">
            <div className="h-1.5 w-full bg-surface-2">
              <motion.div className={`h-full ${status === "error" ? "bg-danger" : "bg-gradient-to-r from-accent to-teal"}`}
                animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: EASE }} />
            </div>
            <div className="p-5 sm:p-6">
              {status === "error" ? (
                <div role="alert">
                  <p className="font-semibold">We couldn&apos;t finish this plan.</p>
                  <p className="mt-1 text-ink-2">{error}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button onClick={() => setAttempt((a) => a + 1)}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 font-semibold text-bg">
                      <RotateCcw className="size-4" aria-hidden /> Try again
                    </button>
                    <Link href="/" className="inline-flex h-11 items-center rounded-full border border-line px-5 font-semibold text-ink-2 hover:text-ink">
                      Change the trip
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <AgentSteps steps={steps} done={false} />
                  <p className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-xs text-ink-3">
                    <span>Weather, maps and routes are looked up live — this takes a minute or two.</span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink-2">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span>
                  </p>
                </>
              )}
            </div>
          </motion.div>
          {hero && (
            <p className="mt-4 text-[11px] text-ink-3">
              Photo by <a href={hero.author_url} target="_blank" rel="noreferrer" className="underline">{hero.author}</a> on{" "}
              <a href={hero.source_url} target="_blank" rel="noreferrer" className="underline">Unsplash</a>
            </p>
          )}
        </main>
      </div>
    );
  }

  const split = budgetSplit(it);
  const total = split.stay + split.transport + split.activities + split.food;
  const checks = summarizeChecks(result.first_issues, result.issues);
  const stops = it.days.reduce((n, d) => n + d.activities.length, 0);
  const pinned = it.days.reduce((n, d) => n + d.activities.filter((a) => a.place.lat != null).length, 0);
  const tabs: { id: Tab; label: string; icon: typeof List; badge?: number }[] = [
    { id: "itinerary", label: "Itinerary", icon: List },
    { id: "budget", label: "Budget", icon: Wallet },
    { id: "checks", label: "Checks", icon: ShieldCheck, badge: checks.open.length || undefined },
    ...(it.tips.length ? [{ id: "tips" as const, label: "Tips", icon: Lightbulb }] : []),
  ];

  return (
    <>
      <div className="screen-only min-h-dvh">
        {header}
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,44%)] xl:grid-cols-[minmax(0,1fr)_minmax(480px,46%)]">
          {/* Left: the plan */}
          <motion.main id="plan-top" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
            className="min-w-0 scroll-mt-16 px-3 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-16 xl:px-10">
            {/* Hero */}
            <section className="relative overflow-hidden rounded-[28px] bg-surface-3" style={{ backgroundColor: hero?.color ?? undefined }}>
              {hero && <img src={hero.url} alt={hero.alt} className="absolute inset-0 h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />
              <div className="relative flex min-h-[260px] flex-col justify-end p-5 text-white sm:min-h-[320px] sm:p-8">
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">
                    <CalendarDays className="size-3.5" aria-hidden /> {niceDate(request.start_date)} – {niceDate(endDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">
                    <Users className="size-3.5" aria-hidden /> {request.travelers} {request.travelers === 1 ? "traveller" : "travellers"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">
                    <MapPin className="size-3.5" aria-hidden /> {request.destination}
                  </span>
                </div>
                <h1 className="mt-3 text-3xl font-bold leading-[1.05] sm:text-5xl">{it.title}</h1>
                {hero && <Credit photo={hero} className="mt-3" />}
              </div>
            </section>
            {it.summary && <p className="mt-5 text-base leading-relaxed text-ink-2 sm:text-lg">{it.summary}</p>}

            {/* Key numbers */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 2xl:grid-cols-4">
              <Stat icon={ShieldCheck} label="Quality" value={verdict(result.score)} sub={`${result.score} out of 100`}>
                <ScoreRing score={result.score} size={48} />
              </Stat>
              <Stat icon={Wallet} label="Est. cost" value={money(total, request.currency)}
                sub={total <= request.budget ? `${money(request.budget - total, request.currency)} to spare` : `${money(total - request.budget, request.currency)} over`} />
              <Stat icon={MapPin} label="Stops" value={stops} sub={`${pinned} on the map · ${it.days.length} days`} />
              <Stat icon={ShieldCheck} label="Checks" value={`${checks.passed} / ${CHECKS.length}`}
                sub={checks.fixed.length ? `passed · ${checks.fixed.length} fixed for you` : "passed first time"} />
            </div>

            {/* Tabs (+ day chips on the itinerary) */}
            <div className="sticky top-16 z-30 -mx-3 mt-8 border-b border-line bg-bg/90 px-3 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 xl:-mx-10 xl:px-10">
              <div role="tablist" aria-label="Plan sections"
                className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface-2/70 p-1">
                {tabs.map((t) => (
                  <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                    className={`relative flex min-w-fit flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition sm:px-4 ${tab === t.id ? "text-ink" : "text-ink-3 hover:text-ink"}`}>
                    {tab === t.id && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-xl bg-surface-1 shadow-card ring-1 ring-line" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                    <t.icon className="relative hidden size-4 sm:block" aria-hidden />
                    <span className="relative">{t.label}</span>
                    {t.badge ? <span className="relative grid size-5 place-items-center rounded-full bg-amber-soft text-[11px] text-amber">{t.badge}</span> : null}
                  </button>
                ))}
              </div>
              {tab === "itinerary" && (
                <nav aria-label="Days" className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 py-0.5">
                  <button onClick={() => goToDay(null)}
                    className={`flex shrink-0 items-center rounded-2xl px-4 py-2 text-sm font-semibold transition ${selectedDay == null ? "bg-ink text-bg shadow-card" : "bg-surface-1 text-ink-2 ring-1 ring-line hover:text-ink hover:ring-line-strong"}`}>
                    All days
                  </button>
                  {it.days.map((d) => (
                    <button key={d.day} onClick={() => goToDay(d.day)}
                      className={`flex shrink-0 flex-col items-start rounded-2xl px-4 py-1.5 text-left leading-tight transition ${selectedDay === d.day ? "bg-ink text-bg shadow-card" : "bg-surface-1 text-ink-2 ring-1 ring-line hover:text-ink hover:ring-line-strong"}`}>
                      <span className="text-sm font-semibold">Day {d.day}</span>
                      {d.date ? <span className="text-[11px] font-medium opacity-70">{niceDate(d.date)}</span> : null}
                    </button>
                  ))}
                </nav>
              )}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} role="tabpanel" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE }} className="pt-6">
                {tab === "itinerary" && (
                  <div className="space-y-12">
                    {it.days.map((d) => (
                      <DayCard key={d.day} day={d} currency={request.currency} media={media}
                        activeStop={activeStop} onStop={pickStop} flagged={flaggedByDay(d.day)} />
                    ))}
                  </div>
                )}
                {tab === "budget" && <BudgetBreakdown it={it} budget={request.budget} currency={request.currency} />}
                {tab === "checks" && (
                  <div className="space-y-5">
                    <ChecksPanel firstIssues={result.first_issues} issues={result.issues} fixRounds={result.fix_rounds} />
                    <div className="card p-5 sm:p-6">
                      <h3 className="flex items-center gap-2 text-lg font-bold"><Sparkles className="size-5 text-accent" aria-hidden /> How this plan was made</h3>
                      <div className="mt-4"><AgentSteps steps={result.steps} done /></div>
                      <p className="mt-4 border-t border-line pt-3 text-xs text-ink-3">Model: {result.provider}</p>
                    </div>
                  </div>
                )}
                {tab === "tips" && (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {it.tips.map((t, i) => (
                      <motion.li key={t} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                        className="card flex gap-3 p-4 text-[15px] leading-relaxed text-ink-2">
                        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-amber-soft text-amber"><Lightbulb className="size-4" aria-hidden /></span>
                        {t}
                      </motion.li>
                    ))}
                  </ul>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.main>

          {/* Right: the map (desktop) */}
          <aside className="hidden border-l border-line lg:block" aria-label="Map">
            <div className="sticky top-16 h-[calc(100dvh-64px)]">
              <TripMap days={it.days} selectedDay={selectedDay} activeStop={activeStop} onStopClick={pickStopOnMap} />
              {selectedDay != null && (
                <button onClick={() => goToDay(null)}
                  className="absolute left-4 top-4 rounded-full border border-line bg-surface-1 px-4 py-2 text-sm font-semibold shadow-card transition hover:shadow-pop">
                  Showing day {selectedDay} · Show all
                </button>
              )}
            </div>
          </aside>
        </div>

        {/* Phone: full-screen map + toggle */}
        <AnimatePresence>
          {mapOpen && (
            <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }} transition={{ duration: 0.3, ease: EASE }}
              className="fixed inset-x-0 bottom-0 top-16 z-30 bg-bg lg:hidden" aria-label="Map">
              <TripMap days={it.days} selectedDay={selectedDay} activeStop={activeStop} onStopClick={pickStop} />
              <div className="no-scrollbar absolute inset-x-0 top-3 flex gap-1.5 overflow-x-auto px-3">
                <button onClick={() => { setSelectedDay(null); setActiveStop(null); }}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold shadow-card ${selectedDay == null ? "bg-ink text-bg" : "bg-surface-1 text-ink-2"}`}>All</button>
                {it.days.map((d) => (
                  <button key={d.day} onClick={() => { setSelectedDay(d.day); setActiveStop(null); }}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold shadow-card ${selectedDay === d.day ? "bg-ink text-bg" : "bg-surface-1 text-ink-2"}`}>
                    Day {d.day}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <button onClick={() => setMapOpen((o) => !o)}
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-bg shadow-pop transition active:scale-95 lg:hidden">
          {mapOpen ? <><List className="size-5" aria-hidden /> Show plan</> : <><MapIcon className="size-5" aria-hidden /> Show map</>}
        </button>
      </div>

      <PrintDocument request={request} result={result} photo={hero} />
    </>
  );
}
