import Link from "next/link";

export default function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="TripPilot home">
      <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-strong shadow-[0_6px_24px_-6px_rgb(245_177_76/0.7)]">
        <svg viewBox="0 0 24 24" className="size-5 text-[#1a1206] transition group-hover:-rotate-12" fill="currentColor" aria-hidden>
          <path d="M21.4 3.6a1.5 1.5 0 0 0-1.6-.33L3.3 9.9a1 1 0 0 0 .06 1.88l6.3 2.06 2.06 6.3a1 1 0 0 0 1.88.06l6.63-16.5a1.5 1.5 0 0 0-.83-2.1Z" />
        </svg>
      </span>
      <span className="font-display text-xl font-semibold tracking-tight">
        Trip<span className="text-accent">Pilot</span>
      </span>
    </Link>
  );
}
