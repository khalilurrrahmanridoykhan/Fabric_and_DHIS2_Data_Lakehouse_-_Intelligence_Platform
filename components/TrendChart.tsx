"use client";

import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ComposeOption } from "echarts/core";
import type { LineSeriesOption } from "echarts/charts";
import type { GridComponentOption, LegendComponentOption, TooltipComponentOption } from "echarts/components";
import { formatMonthLabel } from "@/lib/data/selectors";
import { formatNumber } from "@/lib/format";
import { ALERT } from "@/lib/viz/palette";
import { watchThemeColors, type ThemeColors } from "@/lib/viz/theme-colors";

echarts.use([LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

type ChartOption = ComposeOption<LineSeriesOption | GridComponentOption | LegendComponentOption | TooltipComponentOption>;

export type ChartSeries = {
  name: string;
  values: (number | null)[];
  unit: string;
  /** Which theme color to draw this series in. "secondary" is for a dashed reference line. */
  color: "accent" | "series2" | "secondary";
  dashed?: boolean;
  /** Area wash under the line; only sensible for a single hero series. */
  area?: boolean;
};

export type ChartMarker = { index: number; label: string };

function resolveColor(colors: ThemeColors, color: ChartSeries["color"]): string {
  if (color === "series2") return colors.series2;
  if (color === "secondary") return colors.textSecondary;
  return colors.accent;
}

export default function TrendChart({
  months,
  series,
  title,
  markers,
  tooltipNotes,
  headingLevel = 3,
}: {
  months: string[];
  series: ChartSeries[];
  title: string;
  markers?: ChartMarker[];
  /** One extra tooltip line per month (e.g. how many districts reported), or
   * null/undefined for a month with nothing to add. */
  tooltipNotes?: (string | null | undefined)[];
  /** The section's place in the page's heading outline (default 3, for a chart nested under its own h2). */
  headingLevel?: 2 | 3;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const hasData = series.some((s) => s.values.some((v) => v !== null));

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasData) return;

    let chart: echarts.ECharts;
    try {
      chart = echarts.init(container, undefined, { renderer: "canvas" });
    } catch {
      queueMicrotask(() => setStatus("error"));
      return;
    }
    chartRef.current = chart;

    const buildOption = (): ChartOption => {
      const style = getComputedStyle(document.documentElement);
      const colors: ThemeColors = {
        page: style.getPropertyValue("--color-page").trim(),
        surface: style.getPropertyValue("--color-surface").trim(),
        textPrimary: style.getPropertyValue("--color-text-primary").trim(),
        textSecondary: style.getPropertyValue("--color-text-secondary").trim(),
        gridline: style.getPropertyValue("--color-gridline").trim(),
        baseline: style.getPropertyValue("--color-baseline").trim(),
        accent: style.getPropertyValue("--color-accent").trim(),
        series2: style.getPropertyValue("--color-series-2").trim(),
        border: style.getPropertyValue("--color-border").trim(),
      };

      return {
        grid: { left: 56, right: 16, top: series.length > 1 ? 32 : 16, bottom: 32 },
        legend:
          series.length > 1
            ? {
                top: 0,
                left: 0,
                icon: "roundRect",
                itemWidth: 14,
                itemHeight: 3,
                textStyle: { color: colors.textSecondary, fontSize: 12 },
              }
            : undefined,
        xAxis: {
          type: "category",
          data: months.map(formatMonthLabel),
          axisLine: { lineStyle: { color: colors.baseline } },
          axisTick: { show: false },
          axisLabel: { color: colors.textSecondary, fontSize: 11 },
        },
        yAxis: {
          type: "value",
          splitLine: { lineStyle: { color: colors.gridline } },
          axisLabel: {
            color: colors.textSecondary,
            fontSize: 11,
            formatter: (value: number) => formatNumber(value),
          },
        },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "line", lineStyle: { color: colors.baseline } },
          backgroundColor: colors.surface,
          borderColor: colors.gridline,
          textStyle: { color: colors.textPrimary },
          formatter: (params) => {
            const items = Array.isArray(params) ? params : [params];
            if (items.length === 0) return "";
            const rows = items.map((item) => {
              const s = series[item.seriesIndex ?? 0];
              const raw = Array.isArray(item.value) ? item.value[item.value.length - 1] : item.value;
              const value = raw as number | null;
              const text = value === null || value === undefined ? "No report" : `${formatNumber(value)} ${s?.unit ?? ""}`;
              return `${item.marker}${item.seriesName}: <strong>${text}</strong>`;
            });
            const index = items[0].dataIndex ?? -1;
            const marker = markers?.find((m) => m.index === index);
            const markerLine = marker
              ? `<div style="display:flex;align-items:center;gap:6px;font-weight:600;margin-top:4px"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${ALERT}"></span>${marker.label}</div>`
              : "";
            const note = tooltipNotes?.[index];
            const noteLine = note
              ? `<div style="color:${colors.textSecondary};margin-top:4px">${note}</div>`
              : "";
            return `${items[0].name}<br/>${rows.join("<br/>")}${noteLine}${markerLine}`;
          },
        },
        series: series.map((s, seriesIndex): LineSeriesOption => {
          const color = resolveColor(colors, s.color);
          const data: (number | null | { value: number | null; itemStyle: Record<string, unknown>; symbolSize: number })[] =
            seriesIndex === 0 && markers?.length
              ? s.values.map((v, i) => {
                  const marker = markers.find((m) => m.index === i);
                  if (!marker) return v;
                  return {
                    value: v,
                    itemStyle: { color: ALERT, borderColor: colors.surface, borderWidth: 2 },
                    symbolSize: 12,
                  };
                })
              : s.values;

          return {
            name: s.name,
            type: "line",
            data,
            connectNulls: false,
            showSymbol: !s.dashed,
            symbol: "circle",
            symbolSize: 8,
            lineStyle: { width: s.dashed ? 1.5 : 2, color, type: s.dashed ? "dashed" : "solid" },
            itemStyle: { color, borderColor: colors.surface, borderWidth: 2 },
            areaStyle: s.area ? { color, opacity: 0.1 } : undefined,
          };
        }),
      };
    };

    chart.setOption(buildOption());
    queueMicrotask(() => setStatus("ready"));

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);
    const stopWatchingTheme = watchThemeColors(() => chart.setOption(buildOption()));

    return () => {
      window.removeEventListener("resize", handleResize);
      stopWatchingTheme();
      chart.dispose();
      chartRef.current = null;
    };
  }, [months, series, markers, tooltipNotes, hasData]);

  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <div>
      <Heading className="mb-2 text-sm font-medium text-text-secondary">{title}</Heading>
      {!hasData ? (
        <p className="text-sm text-text-secondary">No data available for this selection.</p>
      ) : (
        <>
          <div ref={containerRef} className="h-64 w-full sm:h-72" />
          {status === "error" ? (
            <p className="mt-2 text-sm text-text-secondary">The chart isn&apos;t available in this browser. See the table below.</p>
          ) : null}
          {(() => {
            const table = (
              <table className={status === "error" ? "mt-3 w-full text-sm" : undefined}>
                <caption className={status === "error" ? "sr-only-table" : undefined}>{title}</caption>
                <thead>
                  <tr>
                    <th className="text-left font-medium text-text-secondary" scope="col">
                      Month
                    </th>
                    {series.map((s) => (
                      <th key={s.name} className="text-right font-medium text-text-secondary" scope="col">
                        {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {months.map((m, i) => (
                    <tr key={m}>
                      <td>{formatMonthLabel(m)}</td>
                      {series.map((s) => (
                        <td key={s.name} className="text-right [font-variant-numeric:tabular-nums]">
                          {s.values[i] === null ? "No report" : formatNumber(s.values[i] as number)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
            return status === "error" ? table : <div className="sr-only-table">{table}</div>;
          })()}
        </>
      )}
    </div>
  );
}
