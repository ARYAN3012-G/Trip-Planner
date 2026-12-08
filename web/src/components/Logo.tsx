import Link from "next/link";

export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-[#ff8a4c] via-[#f0582f] to-[#d9382a] shadow-[0_8px_20px_-8px_rgb(240_88_47/0.8)] ${className}`}>
      <svg viewBox="0 0 24 24" className="size-[55%] text-white transition duration-500 group-hover:-rotate-12" fill="currentColor" aria-hidden>
        <path d="M21.4 3.6a1.5 1.5 0 0 0-1.6-.33L3.3 9.9a1 1 0 0 0 .06 1.88l6.3 2.06 2.06 6.3a1 1 0 0 0 1.88.06l6.63-16.5a1.5 1.5 0 0 0-.83-2.1Z" />
      </svg>
    </span>
  );
}

export default function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="TripPilot home">
      <LogoMark />
      <span className={`font-display text-[21px] font-bold tracking-tight text-ink ${compact ? "hidden sm:inline" : ""}`}>
        Trip<span className="text-accent">Pilot</span>
      </span>
    </Link>
  );
}
