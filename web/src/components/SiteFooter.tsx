import Link from "next/link";
import Logo from "@/components/Logo";

export default function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface-1/50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-2">
            AI trip plans, checked against real weather, maps, travel times and your budget.
          </p>
        </div>
        <nav aria-label="Footer" className="text-sm">
          <p className="font-semibold">Explore</p>
          <ul className="mt-3 space-y-2 text-ink-2">
            <li><Link href="/#plan" className="hover:text-ink">Plan a trip</Link></li>
            <li><Link href="/#how" className="hover:text-ink">How it works</Link></li>
            <li><Link href="/#features" className="hover:text-ink">Features</Link></li>
            <li><Link href="/trips" className="hover:text-ink">My trips</Link></li>
          </ul>
        </nav>
        <div className="text-sm">
          <p className="font-semibold">Data from</p>
          <p className="mt-3 leading-relaxed text-ink-2">
            Map data © OpenStreetMap contributors · Weather by Open-Meteo · Routes by OSRM · Holidays by Nager.Date ·
            Photos from Unsplash &amp; Wikimedia
          </p>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 text-xs text-ink-3 sm:px-6 lg:px-8">
          <p>© {2026} TripPilot. Always double-check bookings and opening hours before you go.</p>
          <p className="flex gap-4">
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <Link href="/terms" className="hover:text-ink">Terms</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
