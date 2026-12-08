const R = 30;
const C = 2 * Math.PI * R;

function verdict(score: number) {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Fair";
  return "Needs work";
}

/** Quality score 0-100 as a ring, with the number and a word (never colour alone). */
export default function ScoreRing({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, score)) / 100;
  return (
    <div className="flex items-center gap-3" title={`Quality score ${score} out of 100`}>
      <svg viewBox="0 0 72 72" className="size-[72px] -rotate-90" role="img" aria-label={`Quality ${score} of 100: ${verdict(score)}`}>
        <circle cx="36" cy="36" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
        <circle cx="36" cy="36" r={R} fill="none" stroke="var(--teal)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <div>
        <p className="font-display text-3xl font-semibold leading-none">{score}<span className="text-base text-ink-3">/100</span></p>
        <p className="mt-1 text-sm text-ink-2">{verdict(score)} plan</p>
      </div>
    </div>
  );
}
