"use client";

import createGlobe from "cobe";
import { useEffect, useRef } from "react";
import { useIsDark } from "@/components/theme";

// Popular trips: [lat, lon]
const SPOTS: [number, number][] = [
  [9.93, 76.26], // Kochi
  [15.49, 73.82], // Goa
  [26.91, 75.79], // Jaipur
  [32.24, 77.19], // Manali
  [27.17, 78.04], // Agra
  [34.08, 74.8], // Srinagar
  [11.94, 79.81], // Puducherry
  [-8.41, 115.19], // Bali
  [13.75, 100.5], // Bangkok
  [25.2, 55.27], // Dubai
  [48.86, 2.35], // Paris
  [35.68, 139.69], // Tokyo
  [1.35, 103.82], // Singapore
  [27.71, 85.32], // Kathmandu
  [4.17, 73.51], // Malé
  [41.9, 12.5], // Rome
  [51.5, -0.12], // London
  [-33.87, 151.21], // Sydney
  [40.71, -74.0], // New York
];
const HOME: [number, number] = [19.08, 72.88]; // Mumbai
// Trips from India plus routes elsewhere, so arcs are visible whichever side of the globe faces you.
const ARCS: [[number, number], [number, number]][] = [
  [HOME, SPOTS[7]], [HOME, SPOTS[9]], [HOME, SPOTS[10]], [HOME, SPOTS[11]], [HOME, SPOTS[0]], [HOME, SPOTS[3]],
  [SPOTS[16], SPOTS[18]], [SPOTS[10], SPOTS[15]], [SPOTS[11], SPOTS[17]], [SPOTS[9], SPOTS[16]], [SPOTS[8], SPOTS[12]],
  [SPOTS[18], SPOTS[10]], [HOME, SPOTS[12]], [SPOTS[2], SPOTS[13]],
];

// Each arc draws itself, stays a while, then disappears and comes back later: an endless stream of trips.
const GROW = 1.6; // seconds to draw
const HOLD = 2.6; // seconds fully drawn
const CYCLE = 6.5; // seconds between one arc's starts
function arcProgress(t: number, i: number) {
  const local = (t + 6 - i * (CYCLE / ARCS.length) * 1.9) % CYCLE;
  if (local < 0) return 0;
  if (local < GROW) return local / GROW;
  if (local < GROW + HOLD) return 1;
  return 0;
}

export default function Globe({ className = "", speed = 0.0025 }: { className?: string; speed?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; phi: number } | null>(null);
  const dark = useIsDark();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = canvas.offsetWidth;
    // cobe angles for a location: phi = PI - (lon - PI/2), theta = lat (radians). Start over India.
    let phi = Math.PI - ((78 * Math.PI) / 180 - Math.PI / 2);
    let dragOffset = 0;
    let raf = 0;
    const t0 = performance.now();

    const globe = createGlobe(canvas, {
      devicePixelRatio: Math.min(window.devicePixelRatio, 2),
      width: width * 2,
      height: width * 2,
      phi,
      theta: 0.28,
      dark: dark ? 1 : 0,
      diffuse: dark ? 1.3 : 1.2,
      mapSamples: 22000,
      mapBrightness: dark ? 6 : 10,
      mapBaseBrightness: dark ? 0.03 : 0,
      baseColor: dark ? [0.13, 0.15, 0.2] : [0.98, 0.96, 0.93],
      markerColor: [0.93, 0.33, 0.17],
      glowColor: dark ? [0.15, 0.45, 0.5] : [1, 0.9, 0.82],
      markers: [
        { location: HOME, size: 0.08 },
        ...SPOTS.map((location) => ({ location, size: 0.035 })),
      ],
      arcs: ARCS.map(([from, to]) => ({ from, to, progress: 0 })),
      arcColor: dark ? [0.2, 0.85, 0.75] : [0.04, 0.55, 0.48],
      arcWidth: 0.7,
      arcHeight: 0.3,
      markerElevation: 0.01,
      opacity: dark ? 0.95 : 1,
    });

    const onResize = () => {
      width = canvas.offsetWidth;
      globe.update({ width: width * 2, height: width * 2 });
    };
    window.addEventListener("resize", onResize);

    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      if (!drag.current && !reduced) phi += speed;
      globe.update({
        phi: phi + dragOffset,
        arcs: ARCS.map(([from, to], i) => ({ from, to, progress: reduced ? 1 : arcProgress(t, i) })),
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    canvas.style.opacity = "1";

    const down = (e: PointerEvent) => {
      drag.current = { x: e.clientX, phi: dragOffset };
      canvas.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (drag.current) dragOffset = drag.current.phi + (e.clientX - drag.current.x) / 200;
    };
    const up = () => {
      drag.current = null;
      canvas.style.cursor = "grab";
    };
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    return () => {
      cancelAnimationFrame(raf);
      globe.destroy();
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [dark, speed]);

  return (
    <div className={`relative aspect-square ${className}`}>
      <canvas
        ref={canvasRef}
        aria-label="Spinning globe with trips flying out from India to popular destinations"
        role="img"
        className="h-full w-full cursor-grab opacity-0 transition-opacity duration-1000"
        style={{ contain: "layout paint size" }}
      />
    </div>
  );
}
