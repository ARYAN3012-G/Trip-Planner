"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import AccountButton from "@/components/auth/AccountButton";
import Logo from "@/components/Logo";
import { ThemeToggle } from "@/components/theme";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#destinations", label: "Destinations" },
  { href: "/trips", label: "My trips" },
];

/** Site navigation: transparent at the top, frosted once you scroll; a full menu sheet on phones. */
export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled || open
      ? "border-b border-line bg-bg/80 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:h-[72px] sm:px-6 lg:px-8">
        <Logo />
        <nav className="ml-8 hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}
              className="rounded-full px-3.5 py-2 text-[15px] font-medium text-ink-2 transition hover:bg-surface-2 hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className="hidden sm:grid" />
          <AccountButton />
          <Link href="/#plan"
            className="hidden items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90 sm:inline-flex">
            Plan a trip <ArrowRight className="size-4" aria-hidden />
          </Link>
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 place-items-center rounded-full border border-line bg-surface-1 text-ink lg:hidden">
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav id="mobile-menu" aria-label="Main"
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "calc(100dvh - 64px)" }} exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-line bg-bg lg:hidden">
            <div className="flex h-full flex-col px-5 pb-8 pt-4">
              {LINKS.map((l, i) => (
                <motion.div key={l.href} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.05 }}>
                  <Link href={l.href} onClick={() => setOpen(false)}
                    className="flex items-center justify-between border-b border-line py-4 font-display text-2xl font-semibold">
                    {l.label} <ArrowRight className="size-5 text-ink-3" aria-hidden />
                  </Link>
                </motion.div>
              ))}
              <div className="mt-auto flex items-center gap-3">
                <ThemeToggle />
                <Link href="/#plan" onClick={() => setOpen(false)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 font-semibold text-bg">
                  Plan a trip <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
