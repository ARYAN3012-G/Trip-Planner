"use client";

/* eslint-disable @next/next/no-img-element -- Unsplash images are hotlinked as their API terms require */
import { ArrowLeft, CalendarDays, CalendarPlus, Check, Gauge, Link2, Printer, RotateCcw, Users, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AccountButton from "@/components/auth/AccountButton";
import Logo from "@/components/Logo";
import { ApiError, destinationPhotos, placesMedia, streamPlan } from "@/lib/api";
import { downloadIcs } from "@/lib/calendar";
import { addDays, money, niceDate, requestToParams } from "@/lib/format";
import { takePendingSave } from "@/lib/trips";
import type { Photo, PlaceInfo, PlanResult, Step, TripRequest } from "@/lib/types";
import AgentSteps from "./AgentSteps";
import BudgetBreakdown from "./BudgetBreakdown";
import ChecksPanel from "./ChecksPanel";
import DayCard from "./DayCard";
import SaveButton from "./SaveButton";
import ScoreRing from "./ScoreRing";
import TripMap, { type StopRef } from "./TripMap";

type Status = "planning" | "done" | "error";

function Credit({ photo }: { photo: Photo }) {
  return (
    <p className="text-[11px] text-white/60">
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

  // Keep the selected day in sync with scrolling.
  useEffect(() => {
    if (!result) return;
    const sections = result.itinerary.days.map((d) => document.getElementById(`day-${d.day}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setSelectedDay(Number(top.target.id.replace("day-", "")));
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [result]);

  const goToDay = useCallback((day: number | null) => {
    setSelectedDay(day);
    setActiveStop(null);
    if (day != null) document.getElementById(`day-${day}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const pickStop = useCallback((s: StopRef) => {
    setActiveStop(s);
    setSelectedDay(s.day);
  }, []);

  const copyLink = async () => {
    try {
      // Saved trips are private, so share the plan's settings instead: the link plans it afresh.
      const url = saved ? `${window.location.origin}/plan?${requestToParams(request)}` : window.location.href;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const hero = photos[0];
  const it = result?.itinerary;
  const flaggedByDay = (day: number) => (result?.issues ?? []).filter((i) => i.day === day).length;
  const endDate = addDays(request.start_date, request.days - 1);

  return (
    <div className="min-h-dvh">
      {/* Backdrop photo */}
      <div className="fixed inset-0 -z-10">
        <AnimatePresence>
          {hero && (
            <motion.img key={hero.url} src={hero.url} alt="" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.6 }} className="h-full w-full object-cover" style={{ backgroundColor: hero.color ?? undefined }} />
          )}
        </AnimatePresence>
        <div className={`absolute inset-0 transition-all duration-1000 ${status === "done"
          ? "bg-bg/[0.92] backdrop-blur-xl" : "bg-gradient-to-b from-bg/70 via-bg/60 to-bg/95"}`} />
      </div>

      <header className="sticky top-0 z-30 border-b border-line bg-bg/70 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3 sm:px-6">
          <Logo />
          {status === "done" && it && (
            <nav className="ml-4 hidden items-center gap-1 overflow-x-auto md:flex" aria-label="Days">
              <button onClick={() => goToDay(null)}
                className={`rounded-full px-3 py-1.5 text-sm transition ${selectedDay == null ? "bg-white/10 text-ink" : "text-ink-2 hover:text-ink"}`}>
                Overview
              </button>
              {it.days.map((d) => (
                <button key={d.day} onClick={() => goToDay(d.day)}
                  className={`rounded-full px-3 py-1.5 text-sm transition ${selectedDay === d.day ? "bg-accent text-[#1a1206]" : "text-ink-2 hover:text-ink"}`}>
                  Day {d.day}
                </button>
              ))}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2">
            {status === "done" && (
              <>
                {result && (
                  <SaveButton request={request} result={result} planKey={key} savedId={savedId}
                    onSaved={setSavedId} autoSave={autoSave} />
                )}
                <button onClick={copyLink} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink">
                  {copied ? <Check className="size-4 text-teal" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
                  <span className="hidden sm:inline">{copied ? "Copied" : "Share"}</span>
                </button>
                {result && (
                  <button onClick={() => downloadIcs(result)} title="Add every stop to your calendar"
                    className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink">
                    <CalendarPlus className="size-4" aria-hidden /> <span className="hidden sm:inline">Calendar</span>
                  </button>
                )}
                <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink">
                  <Printer className="size-4" aria-hidden /> <span className="hidden sm:inline">PDF</span>
                </button>
              </>
            )}
            <Link href="/" className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10">
              <ArrowLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">New trip</span>
            </Link>
            <AccountButton />
          </div>
        </div>
      </header>

      {/* Plain swap: a "wait" exit transition here could stall and leave the page blank. */}
        {status !== "done" || !result || !it ? (
          <motion.main key="planning" className="mx-auto grid min-h-[calc(100dvh-64px)] max-w-3xl place-items-center px-5 py-10">
            <div className="w-full">
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm font-medium uppercase tracking-[0.2em] text-accent">
                {status === "error" ? "Something went wrong" : example ? "Example plan · replaying a real run" : "Planning your trip"}
              </motion.p>
              <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
                {request.days} {request.days === 1 ? "day" : "days"} in {request.destination}
              </motion.h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
                <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden /> {niceDate(request.start_date)} – {niceDate(endDate)}</span>
                <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden /> {request.travelers} · {request.group_type}</span>
                <span className="inline-flex items-center gap-1.5"><Wallet className="size-4" aria-hidden /> {money(request.budget, request.currency)}</span>
                <span className="inline-flex items-center gap-1.5"><Gauge className="size-4" aria-hidden /> {request.pace}</span>
              </p>

              <div className="glass mt-8 rounded-3xl p-5 sm:p-6">
                {status === "error" ? (
                  <div role="alert">
                    <p className="text-ink">{error}</p>
                    <button onClick={() => setAttempt((a) => a + 1)}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 font-semibold text-[#1a1206]">
                      <RotateCcw className="size-4" aria-hidden /> Try again
                    </button>
                  </div>
                ) : (
                  <>
                    <AgentSteps steps={steps} done={false} />
                    <p className="mt-4 border-t border-line pt-3 text-xs text-ink-3">
                      {elapsed}s · Real checks take a minute or two: weather, maps and routes are looked up live.
                    </p>
                  </>
                )}
              </div>
              {hero && <div className="mt-4"><Credit photo={hero} /></div>}
            </div>
          </motion.main>
        ) : (
          <motion.main key="result" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            className="mx-auto max-w-[1500px] px-4 pb-20 pt-6 sm:px-6">
            {/* Hero */}
            <section className="relative overflow-hidden rounded-[2rem] border border-line">
              {hero && <img src={hero.url} alt={hero.alt} className="absolute inset-0 h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/75 to-bg/40" />
              <div className="relative flex min-h-[340px] flex-col justify-end gap-6 p-6 sm:p-10 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-3xl">
                  <p className="inline-flex rounded-full bg-bg/60 px-3 py-1 text-sm font-medium text-accent backdrop-blur">
                    {niceDate(request.start_date)} – {niceDate(endDate)} · {request.travelers} {request.travelers === 1 ? "traveller" : "travellers"}
                  </p>
                  <h1 className="mt-2 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">{it.title}</h1>
                  {it.summary && <p className="mt-3 max-w-2xl text-lg text-ink-2">{it.summary}</p>}
                  {hero && <div className="mt-4"><Credit photo={hero} /></div>}
                </div>
                <div className="glass shrink-0 rounded-3xl p-4">
                  <ScoreRing score={result.score} />
                </div>
              </div>
            </section>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,44%)]">
              <div className="min-w-0 space-y-6">
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <BudgetBreakdown it={it} budget={request.budget} currency={request.currency} />
                  <ChecksPanel firstIssues={result.first_issues} issues={result.issues} fixRounds={result.fix_rounds} />
                </div>

                {/* Mobile map */}
                <div className="h-[360px] lg:hidden">
                  <TripMap days={it.days} selectedDay={selectedDay} activeStop={activeStop} onStopClick={pickStop} />
                </div>

                {it.days.map((d) => (
                  <DayCard key={d.day} day={d} currency={request.currency} media={media}
                    activeStop={activeStop} onStop={pickStop} flagged={flaggedByDay(d.day)} />
                ))}

                {it.tips.length > 0 && (
                  <section className="rounded-3xl border border-line bg-surface-1 p-5">
                    <h3 className="font-semibold">Local tips</h3>
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {it.tips.map((t) => <li key={t} className="rounded-2xl bg-surface-2/60 px-3 py-2 text-sm text-ink-2">{t}</li>)}
                    </ul>
                  </section>
                )}

                <details className="rounded-3xl border border-line bg-surface-1 p-5 text-sm text-ink-2">
                  <summary className="cursor-pointer font-medium text-ink">How this plan was made</summary>
                  <div className="mt-3"><AgentSteps steps={result.steps} done /></div>
                  <p className="mt-3 text-xs text-ink-3">Model: {result.provider}</p>
                </details>
              </div>

              <aside className="hidden lg:block">
                <div className="sticky top-[84px] h-[calc(100dvh-108px)]">
                  <TripMap days={it.days} selectedDay={selectedDay} activeStop={activeStop} onStopClick={pickStop} />
                </div>
              </aside>
            </div>
          </motion.main>
        )}
    </div>
  );
}
