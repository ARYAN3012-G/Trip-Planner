import { AlertTriangle, CheckCircle2, Info, ShieldCheck, Wrench } from "lucide-react";
import type { Issue, IssueKind } from "@/lib/types";

export const KIND_LABEL: Record<IssueKind, string> = {
  budget: "Budget",
  timing: "Timing",
  weather: "Weather",
  pace: "Pace",
  travel_time: "Travel time",
  place_not_found: "Map",
  holiday: "Holiday",
};

export const CHECKS: IssueKind[] = ["budget", "weather", "travel_time", "timing", "pace", "place_not_found"];

const same = (a: Issue, b: Issue) => a.kind === b.kind && a.day === b.day && a.message === b.message;
const blocking = (i: Issue) => i.severity !== "info";

export function summarizeChecks(firstIssues: Issue[], issues: Issue[]) {
  const fixed = firstIssues.filter((f) => blocking(f) && !issues.some((i) => same(i, f)));
  const open = issues.filter(blocking);
  const notes = issues.filter((i) => !blocking(i));
  const passed = CHECKS.filter((k) => !open.some((i) => i.kind === k)).length;
  return { fixed, open, notes, passed };
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">{title}</p>
      <ul className="mt-2.5 space-y-2">{children}</ul>
    </div>
  );
}

/** What the agent checked: problems it fixed, and anything still worth knowing. */
export default function ChecksPanel({
  firstIssues, issues, fixRounds,
}: { firstIssues: Issue[]; issues: Issue[]; fixRounds: number }) {
  const { fixed, open, notes, passed } = summarizeChecks(firstIssues, issues);

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-teal-soft text-teal"><ShieldCheck className="size-5" aria-hidden /></span>
        <div>
          <h3 className="text-lg font-bold">Reality check</h3>
          <p className="text-sm text-ink-2">{passed} of {CHECKS.length} checks passed · {fixRounds > 0 ? `${fixRounds} fix round${fixRounds > 1 ? "s" : ""}` : "passed first time"}</p>
        </div>
      </div>

      <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CHECKS.map((k) => {
          const bad = open.some((i) => i.kind === k);
          return (
            <li key={k} className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-medium ${bad
              ? "border-amber/30 bg-amber-soft text-amber" : "border-teal/25 bg-teal-soft text-teal"}`}>
              {bad ? <AlertTriangle className="size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="size-4 shrink-0" aria-hidden />}
              <span className="truncate">{KIND_LABEL[k]}</span>
              <span className="sr-only">{bad ? "needs a look" : "passed"}</span>
            </li>
          );
        })}
      </ul>

      {fixed.length > 0 && (
        <Group title="Fixed before you saw it">
          {fixed.map((i, n) => (
            <li key={n} className="flex gap-3 rounded-2xl bg-surface-2/60 p-3 text-sm">
              <Wrench className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
              <span className="text-ink-2">
                <span className="font-semibold text-ink">{KIND_LABEL[i.kind]}{i.day ? ` · Day ${i.day}` : ""}</span>
                <span className="block line-through decoration-ink-3/50">{i.message}</span>
              </span>
            </li>
          ))}
        </Group>
      )}

      {open.length > 0 && (
        <Group title="Still worth a look">
          {open.map((i, n) => (
            <li key={n} className="flex gap-3 rounded-2xl border border-amber/25 bg-amber-soft p-3 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" aria-label={i.severity} />
              <span className="text-ink-2"><span className="font-semibold text-ink">{KIND_LABEL[i.kind]}{i.day ? ` · Day ${i.day}` : ""}: </span>{i.message}</span>
            </li>
          ))}
        </Group>
      )}

      {notes.length > 0 && (
        <Group title="Good to know">
          {notes.map((i, n) => (
            <li key={n} className="flex gap-3 rounded-2xl bg-sky-soft p-3 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-sky" aria-label="note" />
              <span className="text-ink-2">{i.day ? <span className="font-semibold text-ink">Day {i.day}: </span> : null}{i.message}</span>
            </li>
          ))}
        </Group>
      )}
    </div>
  );
}
