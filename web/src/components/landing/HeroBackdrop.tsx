/** Decorative, moving background for the hero: twinkling dots, flight paths with planes, colour glows. */

// Deterministic "random" star positions (same on server and client).
const STARS = Array.from({ length: 46 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  // Rounded so server and browser render exactly the same numbers.
  const round = (n: number) => Math.round(n * 10) / 10;
  return { x: round(r(1) * 100), y: round(r(2) * 70), s: 1 + Math.round(r(3) * 2), d: round(r(4) * 4) };
});

// Flight paths keep to the left and right edges so planes never fly over the headline or the prompt.
const PATHS = [
  { id: "fp1", d: "M-60 860 C 140 640, 120 300, 430 -60", dur: "16s", delay: "0s" },
  { id: "fp2", d: "M1500 820 C 1290 600, 1330 280, 1010 -60", dur: "19s", delay: "-7s" },
  { id: "fp3", d: "M-60 330 C 120 300, 230 180, 300 -60", dur: "12s", delay: "-3s" },
  { id: "fp4", d: "M1500 420 C 1330 380, 1210 260, 1150 -60", dur: "14s", delay: "-10s" },
];

// A small plane pointing along +x (animateMotion rotates it to follow the path).
const PLANE = "M13 0 L-3 -2.2 L-9 -10 L-12.5 -10 L-8 -2.2 L-13 -2.2 L-15.5 -6 L-17.5 -6 L-16 0 L-17.5 6 L-15.5 6 L-13 2.2 L-8 2.2 L-12.5 10 L-9 10 L-3 2.2 Z";

export default function HeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="dot-grid absolute inset-0 opacity-60" />

      {/* Colour glows drifting slowly */}
      <div className="absolute -left-[12%] -top-[12%] size-[48vw] max-w-[680px] animate-blob rounded-full bg-[#ff8a4c]/25 blur-[100px] dark:bg-[#ff7a52]/18" />
      <div className="absolute -right-[10%] top-[2%] size-[42vw] max-w-[600px] animate-blob rounded-full bg-teal/20 blur-[100px] [animation-delay:-6s]" />
      <div className="absolute left-[28%] top-[38%] size-[36vw] max-w-[520px] animate-blob rounded-full bg-[#7aa7ff]/20 blur-[110px] [animation-delay:-12s] dark:bg-[#4f7bd9]/15" />

      {/* Twinkling dots (most visible in dark mode) */}
      {STARS.map((s, i) => (
        <span key={i} className="absolute animate-twinkle rounded-full bg-ink/30 dark:bg-white/70"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${-s.d}s` }} />
      ))}

      {/* Flight paths with planes flying along them */}
      <svg className="absolute inset-x-0 top-0 h-[900px] w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice">
        <defs>
          <linearGradient id="fp-fade" x1="0" x2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
            <stop offset="0.5" stopColor="var(--accent)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--teal)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {PATHS.map((p, i) => (
          <g key={p.id} className={i >= 2 ? "hidden lg:inline" : undefined}>
            <path id={p.id} d={p.d} fill="none" stroke="url(#fp-fade)" strokeWidth="1.6" strokeDasharray="6 10" className="animate-dash" />
            <g>
              <path d={PLANE} className="fill-accent" transform="scale(0.85)" />
              <circle r="18" className="fill-accent/10" />
              <animateMotion dur={p.dur} begin={p.delay} repeatCount="indefinite" rotate="auto">
                <mpath href={`#${p.id}`} />
              </animateMotion>
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
