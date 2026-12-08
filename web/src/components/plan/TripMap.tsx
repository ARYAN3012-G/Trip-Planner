"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { Day } from "@/lib/types";

// Bright, readable street map (OpenFreeMap "liberty"), in both themes.
const STYLE = "https://tiles.openfreemap.org/styles/liberty";

export interface StopRef {
  day: number;
  index: number;
}

interface Located {
  day: number;
  index: number;
  n: number; // 1-based number shown on the pin, per day
  lat: number;
  lon: number;
  title: string;
  place: string;
  time: string;
}

function located(days: Day[]): Located[] {
  const out: Located[] = [];
  for (const d of days) {
    let n = 0;
    d.activities.forEach((a, index) => {
      if (a.place.lat == null || a.place.lon == null) return;
      n += 1;
      out.push({ day: d.day, index, n, lat: a.place.lat, lon: a.place.lon, title: a.title, place: a.place.name, time: `${a.start}–${a.end}` });
    });
  }
  return out;
}

function routes(stops: Located[], selected: number | null) {
  const byDay = new Map<number, Located[]>();
  for (const s of stops) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  return {
    type: "FeatureCollection" as const,
    features: [...byDay.entries()].filter(([, ss]) => ss.length > 1).map(([day, ss]) => ({
      type: "Feature" as const,
      properties: { day, active: selected == null || selected === day ? 1 : 0 },
      geometry: { type: "LineString" as const, coordinates: ss.map((s) => [s.lon, s.lat]) },
    })),
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function TripMap({
  days,
  selectedDay,
  activeStop,
  onStopClick,
  className = "",
}: {
  className?: string;
  days: Day[];
  selectedDay: number | null;
  activeStop: StopRef | null;
  onStopClick?: (s: StopRef) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef<{ stop: Located; marker: Marker; el: HTMLElement }[]>([]);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const stops = located(days);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      // Turbopack doesn't emit MapLibre's worker file; a copy is served from /public (postinstall script).
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !box.current) return;
      lib.current = ml;
      const first = stops[0];
      const map = new ml.Map({
        container: box.current,
        style: STYLE,
        center: first ? [first.lon, first.lat] : [78.9, 20.6],
        zoom: first ? 11 : 4,
        attributionControl: { compact: true },
        cooperativeGestures: false,
      });
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      // Only call it failed if the map never loads; single tile errors are normal and recover.
      const giveUp = window.setTimeout(() => setFailed(true), 20000);
      map.on("error", (e) => console.warn("map:", e.error?.message ?? e));
      map.on("load", () => {
        window.clearTimeout(giveUp);
        map.addSource("routes", { type: "geojson", data: routes(stops, selectedDay) });
        map.addLayer({
          id: "routes-glow", type: "line", source: "routes",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#ffffff", "line-width": 8, "line-opacity": ["case", ["==", ["get", "active"], 1], 0.9, 0] },
        });
        map.addLayer({
          id: "routes", type: "line", source: "routes",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": ["case", ["==", ["get", "active"], 1], "#e8502a", "#8a8f9c"],
            "line-width": ["case", ["==", ["get", "active"], 1], 4, 2],
            "line-opacity": ["case", ["==", ["get", "active"], 1], 1, 0.5],
            "line-dasharray": [1.5, 1.2],
          },
        });
        setReady(true);
      });
      mapRef.current = map;
    })().catch(() => setFailed(true));
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map is created once; data effects below keep it in sync
  }, []);

  // Pins: rebuild when the plan changes.
  useEffect(() => {
    const map = mapRef.current;
    const ml = lib.current;
    if (!ready || !map || !ml) return;
    markers.current.forEach((m) => m.marker.remove());
    markers.current = stops.map((stop) => {
      // MapLibre positions the wrapper with `transform`; the pin inside is free to animate.
      const wrap = document.createElement("div");
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", `Day ${stop.day} stop ${stop.n}: ${stop.title}`);
      el.className = "trip-pin";
      el.textContent = String(stop.n);
      wrap.appendChild(el);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onStopClick?.({ day: stop.day, index: stop.index });
      });
      const popup = new ml.Popup({ offset: 18, closeButton: false, maxWidth: "240px" }).setHTML(
        `<p style="font-size:11px;font-weight:600;color:var(--accent);margin:0">Day ${stop.day} · ${esc(stop.time)}</p>` +
          `<p style="font-weight:700;margin:2px 0 0">${esc(stop.title)}</p>` +
          `<p style="font-size:12px;color:var(--text-secondary);margin:2px 0 0">${esc(stop.place)}</p>`,
      );
      const marker = new ml.Marker({ element: wrap }).setLngLat([stop.lon, stop.lat]).setPopup(popup).addTo(map);
      return { stop, marker, el };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `stops` is derived from `days`
  }, [ready, days]);

  // Highlight the selected day and frame it.
  useEffect(() => {
    const map = mapRef.current;
    const ml = lib.current;
    if (!ready || !map || !ml) return;
    (map.getSource("routes") as GeoJSONSource | undefined)?.setData(routes(stops, selectedDay));
    for (const { stop, el } of markers.current) {
      const active = selectedDay == null || stop.day === selectedDay;
      el.setAttribute("data-active", active ? "1" : "0");
      el.parentElement?.style.setProperty("z-index", active ? "2" : "1");
    }
    const focus = stops.filter((s) => selectedDay == null || s.day === selectedDay);
    if (focus.length === 1) {
      map.flyTo({ center: [focus[0].lon, focus[0].lat], zoom: 14, duration: 1200 });
    } else if (focus.length > 1) {
      const b = new ml.LngLatBounds();
      focus.forEach((s) => b.extend([s.lon, s.lat]));
      map.fitBounds(b, { padding: { top: 70, bottom: 70, left: 60, right: 60 }, maxZoom: 15, duration: 1200 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `stops` is derived from `days`
  }, [ready, selectedDay, days]);

  // Fly to a stop picked in the itinerary.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !activeStop) return;
    const m = markers.current.find((x) => x.stop.day === activeStop.day && x.stop.index === activeStop.index);
    if (!m) return;
    markers.current.forEach((x) => {
      x.marker.getPopup()?.remove();
      x.el.setAttribute("data-focus", x === m ? "1" : "0");
    });
    map.flyTo({ center: [m.stop.lon, m.stop.lat], zoom: Math.max(map.getZoom(), 14.5), duration: 900 });
    m.marker.togglePopup();
  }, [ready, activeStop]);

  return (
    <div className={`relative h-full w-full overflow-hidden bg-surface-2 ${className}`}>
      {/* MapLibre sets position:relative on this element, so size it with h-full/w-full, not inset-0 */}
      <div ref={box} className="h-full w-full" />
      {!ready && !failed && <div className="skeleton absolute inset-0" aria-hidden />}
      {failed && (
        <div className="absolute inset-0 grid place-items-center bg-surface-2 p-6 text-center text-sm text-ink-2">
          The map couldn&apos;t load. Check your connection; the itinerary still works.
        </div>
      )}
      {ready && stops.length === 0 && (
        <div className="absolute left-4 top-4 rounded-xl border border-line bg-surface-1 px-3 py-2 text-sm text-ink-2 shadow-card">No stops could be placed on the map.</div>
      )}
    </div>
  );
}
