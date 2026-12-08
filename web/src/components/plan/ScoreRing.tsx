"use client";

import { motion } from "motion/react";

export function verdict(score: number) {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Fair";
  return "Needs work";
}

/** Quality score 0-100 as a ring, with the number and a word (never colour alone). */
export default function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const R = 28;
  const C = 2 * Math.PI * R;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const stroke = score >= 75 ? "var(--teal)" : score >= 60 ? "var(--amber)" : "var(--danger)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`Quality score ${score} out of 100`}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90" role="img" aria-label={`Quality ${score} of 100: ${verdict(score)}`}>
        <circle cx="32" cy="32" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="6" />
        <motion.circle cx="32" cy="32" r={R} fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" strokeDasharray={C}
          initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - pct) }} transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-lg font-bold tabular-nums">{score}</span>
    </div>
  );
}
