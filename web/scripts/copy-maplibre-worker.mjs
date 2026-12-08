// MapLibre 6 starts its web worker from a separate file that Turbopack does not emit.
// Serve a copy from /public and point MapLibre at it (see TripMap.tsx: setWorkerUrl).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json"));
const outDir = join(import.meta.dirname, "..", "public", "maplibre");
mkdirSync(outDir, { recursive: true });
copyFileSync(join(dist, "dist", "maplibre-gl-worker.mjs"), join(outDir, "maplibre-gl-worker.mjs"));
console.log("copied maplibre-gl-worker.mjs to public/maplibre/");
