"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, LngLatBoundsLike, MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useRouter } from "next/navigation";
import type { PublicDistrictFeatureCollection } from "@/lib/data/types";
import { formatNumber } from "@/lib/format";
import { NO_DATA, SEQUENTIAL_BLUE } from "@/lib/viz/palette";
import { watchThemeColors } from "@/lib/viz/theme-colors";

// Turbopack can't statically resolve the worker URL maplibre-gl builds
// internally, so the inline worker 404s and the map never paints unless we
// point it at the prebuilt bundle served from public/ (see
// scripts/copy-maplibre-worker.mjs). Must run before any Map is constructed.
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

export type DistrictValue = { districtId: string; district: string; value: number | null };

const SOURCE_ID = "districts";
const FILL_LAYER = "district-fill";
const LINE_LAYER = "district-line";
const SELECTED_LAYER = "district-selected-outline";
const NO_VALUE_SENTINEL = -1;

function computeBounds(geo: PublicDistrictFeatureCollection): LngLatBoundsLike | undefined {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const visit = (coords: unknown): void => {
    if (!Array.isArray(coords)) return;
    if (typeof coords[0] === "number") {
      const [lng, lat] = coords as [number, number];
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      return;
    }
    for (const c of coords) visit(c);
  };

  for (const feature of geo.features) visit(feature.geometry.coordinates);

  if (!Number.isFinite(minLng)) return undefined;
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

function buildPopupContent(district: string, value: number | null, unit: string): HTMLElement {
  const root = document.createElement("div");
  root.style.fontSize = "13px";
  root.style.lineHeight = "1.4";

  const title = document.createElement("div");
  title.style.fontWeight = "600";
  title.textContent = district;
  root.appendChild(title);

  const body = document.createElement("div");
  body.textContent = value === null ? "No report" : `${formatNumber(value)} ${unit}`;
  root.appendChild(body);

  return root;
}

export default function DistrictMap({
  geo,
  values,
  selectedDistrictId,
  unit,
}: {
  geo: PublicDistrictFeatureCollection;
  values: DistrictValue[];
  selectedDistrictId?: string;
  unit: string;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const valuesRef = useRef(values);
  const selectedRef = useRef(selectedDistrictId);
  const unitRef = useRef(unit);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    valuesRef.current = values;
    selectedRef.current = selectedDistrictId;
    unitRef.current = unit;
  });

  const maxValue = Math.max(1, ...values.map((v) => v.value ?? 0));

  // Mount once: create the map, add layers and interaction handlers. Reactive
  // prop changes (values/selection/theme) are pushed in via refs instead of
  // recreating the map, so the view never flickers or re-fits on a filter change.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: MapLibreMap;
    try {
      map = new maplibregl.Map({
        container,
        style: { version: 8, sources: {}, layers: [] },
        bounds: computeBounds(geo),
        fitBoundsOptions: { padding: 24, animate: false },
        attributionControl: false,
      });
    } catch {
      queueMicrotask(() => setStatus("error"));
      return;
    }

    mapRef.current = map;
    map.scrollZoom.disable();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("error", () => setStatus((current) => (current === "ready" ? current : "error")));

    const applyPaint = () => {
      if (!map.getSource(SOURCE_ID)) return;
      const colors = watchThemeColorsOnce();

      map.setPaintProperty("background", "background-color", colors.page);
      map.setPaintProperty(LINE_LAYER, "line-color", colors.surface);
      map.setPaintProperty(SELECTED_LAYER, "line-color", colors.textPrimary);

      for (const v of valuesRef.current) {
        map.setFeatureState({ source: SOURCE_ID, id: v.districtId }, { value: v.value ?? NO_VALUE_SENTINEL });
      }

      const max = Math.max(1, ...valuesRef.current.map((v) => v.value ?? 0));
      // feature-state is unset (null) for a feature until setFeatureState above has
      // been applied to its tile; coalesce to the "no data" sentinel so the
      // comparison below always sees a number, never null.
      const stateValue: ExpressionSpecification = ["coalesce", ["feature-state", "value"], NO_VALUE_SENTINEL];
      const fillColor: ExpressionSpecification = [
        "case",
        ["<", stateValue, 0],
        NO_DATA,
        ["interpolate", ["linear"], stateValue, 0, SEQUENTIAL_BLUE[0], max, SEQUENTIAL_BLUE[SEQUENTIAL_BLUE.length - 1]],
      ];
      map.setPaintProperty(FILL_LAYER, "fill-color", fillColor);
      map.setFilter(SELECTED_LAYER, ["==", ["get", "district_id"], selectedRef.current ?? "__none__"]);
    };

    function watchThemeColorsOnce() {
      // Synchronous read; the watcher below handles live OS-theme changes.
      const style = getComputedStyle(document.documentElement);
      return {
        page: style.getPropertyValue("--color-page").trim(),
        surface: style.getPropertyValue("--color-surface").trim(),
        textPrimary: style.getPropertyValue("--color-text-primary").trim(),
      };
    }

    map.on("load", () => {
      const colors = watchThemeColorsOnce();
      map.addLayer({ id: "background", type: "background", paint: { "background-color": colors.page } });
      map.addSource(SOURCE_ID, { type: "geojson", data: geo, promoteId: "district_id" });
      map.addLayer({
        id: FILL_LAYER,
        type: "fill",
        source: SOURCE_ID,
        paint: { "fill-color": NO_DATA, "fill-opacity": 0.92 },
      });
      map.addLayer({
        id: LINE_LAYER,
        type: "line",
        source: SOURCE_ID,
        paint: { "line-color": colors.surface, "line-width": 1 },
      });
      map.addLayer({
        id: SELECTED_LAYER,
        type: "line",
        source: SOURCE_ID,
        paint: { "line-color": colors.textPrimary, "line-width": 2.5 },
        filter: ["==", ["get", "district_id"], "__none__"],
      });

      applyPaint();
      setStatus("ready");
    });

    const canvas = map.getCanvas();
    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, maxWidth: "220px" });
    popupRef.current = popup;

    map.on("mouseenter", FILL_LAYER, () => {
      canvas.style.cursor = "pointer";
    });
    map.on("mouseleave", FILL_LAYER, () => {
      canvas.style.cursor = "";
      popup.remove();
    });
    map.on("mousemove", FILL_LAYER, (e) => {
      const feature = e.features?.[0];
      if (!feature) return;
      const districtId = String(feature.id);
      const entry = valuesRef.current.find((v) => v.districtId === districtId);
      if (!entry) return;
      popup
        .setLngLat(e.lngLat)
        .setDOMContent(buildPopupContent(entry.district, entry.value, unitRef.current))
        .addTo(map);
    });
    map.on("click", FILL_LAYER, (e) => {
      const feature = e.features?.[0];
      if (!feature) return;
      const districtId = String(feature.id);
      const params = new URLSearchParams(window.location.search);
      if (selectedRef.current === districtId) {
        params.delete("district");
      } else {
        params.set("district", districtId);
      }
      const query = params.toString();
      router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname, { scroll: false });
    });

    const stopWatchingTheme = watchThemeColors(() => {
      if (map.isStyleLoaded()) applyPaint();
    });

    return () => {
      stopWatchingTheme();
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
    // Mount once: geo is treated as immutable for the component's lifetime (the
    // 13 district borders never change), and `router` is stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push reactive prop changes into the already-mounted map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded() || !map.getSource(SOURCE_ID)) return;

    for (const v of values) {
      map.setFeatureState({ source: SOURCE_ID, id: v.districtId }, { value: v.value ?? NO_VALUE_SENTINEL });
    }
    const stateValue: ExpressionSpecification = ["coalesce", ["feature-state", "value"], NO_VALUE_SENTINEL];
    const fillColor: ExpressionSpecification = [
      "case",
      ["<", stateValue, 0],
      NO_DATA,
      ["interpolate", ["linear"], stateValue, 0, SEQUENTIAL_BLUE[0], maxValue, SEQUENTIAL_BLUE[SEQUENTIAL_BLUE.length - 1]],
    ];
    map.setPaintProperty(FILL_LAYER, "fill-color", fillColor);
    map.setFilter(SELECTED_LAYER, ["==", ["get", "district_id"], selectedDistrictId ?? "__none__"]);
  }, [values, selectedDistrictId, maxValue]);

  return (
    <div>
      <div
        ref={containerRef}
        role="img"
        aria-label="Map of the 13 districts, colored by the selected element's value for the selected month. Use the district filter above for the same selection without the map."
        className="h-72 w-full overflow-hidden rounded-lg border sm:h-[26rem]"
        style={{ borderColor: "var(--color-border)" }}
      />
      {status === "error" ? (
        <p className="mt-2 text-sm text-text-secondary">
          The map isn&apos;t available in this browser. See the table below for the same values.
        </p>
      ) : null}
      {status === "loading" ? <p className="mt-2 text-sm text-text-secondary">Loading map…</p> : null}

      <div className="mt-3 flex flex-wrap items-center gap-4 rounded-lg px-3 py-2 text-xs text-text-secondary" style={{ backgroundColor: "var(--color-page)" }}>
        <div className="flex flex-1 items-center gap-2">
          <span className="font-medium text-text-primary [font-variant-numeric:tabular-nums]">0</span>
          <div
            className="h-2 min-w-20 flex-1 rounded-full sm:max-w-40"
            style={{ background: `linear-gradient(to right, ${SEQUENTIAL_BLUE.join(",")})` }}
            aria-hidden="true"
          />
          <span className="font-medium text-text-primary [font-variant-numeric:tabular-nums]">{formatNumber(maxValue)}</span>
        </div>
        <span className="flex items-center gap-1.5 border-l pl-4" style={{ borderColor: "var(--color-border)" }}>
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: NO_DATA }} aria-hidden="true" />
          No report
        </span>
      </div>

      {(() => {
        const table = (
          <table className={status === "error" ? "mt-3 w-full text-sm" : undefined}>
            <caption className={status === "error" ? "sr-only-table" : undefined}>
              District values for the selected element and month
            </caption>
            <thead>
              <tr>
                <th className="text-left font-medium text-text-secondary" scope="col">
                  District
                </th>
                <th className="text-right font-medium text-text-secondary" scope="col">
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {values.map((v) => (
                <tr key={v.districtId}>
                  <td>{v.district}</td>
                  <td className="text-right [font-variant-numeric:tabular-nums]">
                    {v.value === null ? "No report" : formatNumber(v.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
        return status === "error" ? table : <div className="sr-only-table">{table}</div>;
      })()}
    </div>
  );
}
