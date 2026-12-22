/**
 * Values that are the same in light and dark mode (the dataviz skill's
 * reference palette). Everything that *does* differ by theme (surface,
 * text, gridlines, the one accent) lives in CSS custom properties
 * (app/globals.css) and is read at runtime by `readThemeColors`, so the
 * chart/map canvases stay in step with the OS theme in one place.
 */

/** Sequential blue ramp, step 100 (near zero) to step 700 (max), for the choropleth. */
export const SEQUENTIAL_BLUE = [
  "#cce3fd", // 100
  "#b6d5f8", // 150
  "#9dc8f7", // 200
  "#84b9f3", // 250
  "#6aabf1", // 300
  "#519ced", // 350
  "#338ced", // 400
  "#257de0", // 450
  "#2370cd", // 500
  "#1b64be", // 550
  "#1757ac", // 600
  "#0f4a96", // 650
  "#0e3d7e", // 700
];

/** Reserved for "above expected range" (an alert) and used for nothing else. */
export const ALERT = "#dc3c3d";

/** Neutral fill for "no report" on the map; never part of the sequential ramp. */
export const NO_DATA = "#9c9c9c";
