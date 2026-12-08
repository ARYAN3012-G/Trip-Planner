"use client";

import createGlobe from "cobe";
import { useEffect, useRef } from "react";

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
];
const HOME: [number, number] = [19.08, 72.88]; // Mumbai
const ARCS: [number, number][] = [SPOTS[7], SPOTS[9], SPOTS[10], SPOTS[11], SPOTS[0], SPOTS[3]];

export default function Globe({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; phi: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = canvas.offsetWidth;
    // cobe angles for a location: phi = PI - (lon - PI/2), theta = lat (radians). Start over India.
    let phi = Math.PI - ((78 * Math.PI) / 180 - Math.PI / 2);
    let dragOffset = 0;
    let progress = 0;
    let raf = 0;

    const globe = createGlobe(canvas, {
      devicePixelRatio: Math.min(window.devicePixelRatio, 2),
      width: width * 2,
      height: width * 2,
      phi,
      theta: 0.3,
      dark: 1,
      diffuse: 1.25,
      mapSamples: 20000,
      mapBrightness: 5.5,
      mapBaseBrightness: 0.04,
      baseColor: [0.16, 0.2, 0.3],
      markerColor: [0.96, 0.69, 0.3],
      glowColor: [0.18, 0.5, 0.55],
      markers: [
        { location: HOME, size: 0.07 },
        ...SPOTS.map((location) => ({ location, size: 0.035 })),
      ],
      arcs: ARCS.map((to) => ({ from: HOME, to, progress: 0 })),
      arcColor: [0.18, 0.83, 0.75],
      arcWidth: 0.6,
      arcHeight: 0.28,
      markerElevation: 0.01,
      opacity: 0.92,
    });

    const onResize = () => {
      width = canvas.offsetWidth;
      globe.update({ width: width * 2, height: width * 2 });
    };
    window.addEventListener("resize", onResize);

    const tick = () => {
      if (!drag.current && !reduced) phi += 0.0022;
      if (progress < 1) {
        progress = Math.min(1, progress + 0.006);
        globe.update({ arcs: ARCS.map((to, i) => ({ from: HOME, to, progress: Math.max(0, Math.min(1, progress * 1.6 - i * 0.1)) })) });
      }
      globe.update({ phi: phi + dragOffset });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    canvas.style.opacity = "1";

    const down = (e: PointerEvent) => {
      drag.current = { x: e.clientX, phi: dragOffset };
      canvas.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (drag.current) dragOffset = drag.current.phi + (e.clientX - drag.current.x) / 180;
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
  }, []);

  return (
    <div className={`relative aspect-square ${className}`}>
      <canvas
        ref={canvasRef}
        aria-label="Spinning globe with popular destinations"
        role="img"
        className="h-full w-full cursor-grab opacity-0 transition-opacity duration-1000"
        style={{ contain: "layout paint size" }}
      />
    </div>
  );
}
