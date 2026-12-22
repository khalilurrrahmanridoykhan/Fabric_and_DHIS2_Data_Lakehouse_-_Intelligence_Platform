// Turbopack can't statically resolve the worker URL maplibre-gl builds at
// runtime (`new Worker(new URL(e, import.meta.url))` with `e` a variable, not
// a literal), so the inline worker 404s and the map never paints. The
// documented workaround is to serve maplibre's prebuilt worker bundle as a
// static file and point maplibregl.setWorkerUrl() at it (see
// components/DistrictMap.tsx). Runs on every `npm install` so it always
// matches the installed maplibre-gl version.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(rootDir, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
const destDir = join(rootDir, "public");
const dest = join(destDir, "maplibre-gl-worker.mjs");

mkdirSync(destDir, { recursive: true });
copyFileSync(source, dest);
console.log(`Copied maplibre-gl worker bundle to ${dest}`);
