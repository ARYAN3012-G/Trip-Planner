import { AlertTriangle, CheckCircle2, Info, ShieldCheck, Wrench } from "lucide-react";
import type { Issue, IssueKind } from "@/lib/types";

const KIND_LABEL: Record<IssueKind, string> = {
  budget: "Budget",
  timing: "Timing",
  weather: "Weather",
  pace: "Pace",
  travel_time: "Travel time",
  place_not_found: "Map",
  holiday: "Holiday",
};

const same = (a: Issue, b: Issue) => a.kind === b.kind && a.day === b.day && a.message === b.message;

/** What the agent checked: problems it fixed, and anything still worth knowing. */
export default function ChecksPanel({
  firstIssues, issues, fixRounds,
}: { firstIssues: Issue[]; issues: Issue[]; fixRounds: number }) {
  const blocking = (i: Issue) => i.severity !== "info";
  const fixed = firstIssues.filter((f) => blocking(f) && !issues.some((i) => same(i, f)));
  const open = issues.filter(blocking);
  const notes = issues.filter((i) => !blocking(i));
  const checks: IssueKind[] = ["budget", "weather", "travel_time", "timing", "pace", "place_not_found"];

  return (
    <div className="rounded-3xl border border-line bg-surface-1 p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-teal" aria-hidden />
        <h3 className="font-semibold">Reality check</h3>
        <span className="ml-auto text-xs text-ink-3">{fixRounds > 0 ? `${fixRounds} fix round${fixRounds > 1 ? "s" : ""}` : "passed first time"}</span>
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {checks.map((k) => {
          const bad = open.some((i) => i.kind === k);
          return (
            <li key={k} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ${bad
              ? "bg-amber-400/10 text-amber-200" : "bg-teal/10 text-teal"}`}>
              {bad ? <AlertTriangle className="size-3" aria-hidden /> : <CheckCircle2 className="size-3" aria-hidden />}
              {KIND_LABEL[k]}
            </li>
          );
        })}
      </ul>

      {fixed.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Fixed before you saw it</p>
          <ul className="mt-2 space-y-2">
            {fixed.map((i, n) => (
              <li key={n} className="flex gap-2 text-sm">
                <Wrench className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                <span className="text-ink-2">
                  <span className="font-medium text-ink">{KIND_LABEL[i.kind]}{i.day ? ` · Day ${i.day}` : ""}:</span>{" "}
                  <span className="line-through decoration-ink-3/60">{i.message}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Still worth a look</p>
          <ul className="mt-2 space-y-2">
            {open.map((i, n) => (
              <li key={n} className="flex gap-2 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-label={i.severity} />
                <span className="text-ink-2"><span className="font-medium text-ink">{KIND_LABEL[i.kind]}{i.day ? ` · Day ${i.day}` : ""}:</span> {i.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notes.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Good to know</p>
          <ul className="mt-2 space-y-2">
            {notes.map((i, n) => (
              <li key={n} className="flex gap-2 text-sm">
                <Info className="mt-0.5 size-4 shrink-0 text-sky-300" aria-label="note" />
                <span className="text-ink-2">{i.day ? <span className="font-medium text-ink">Day {i.day}: </span> : null}{i.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
