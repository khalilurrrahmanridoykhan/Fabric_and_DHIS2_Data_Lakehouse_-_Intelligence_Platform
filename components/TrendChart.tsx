"use client";

import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ComposeOption } from "echarts/core";
import type { LineSeriesOption } from "echarts/charts";
import type { GridComponentOption, TooltipComponentOption } from "echarts/components";
import { formatMonthLabel } from "@/lib/data/selectors";
import { formatNumber } from "@/lib/format";
import { watchThemeColors } from "@/lib/viz/theme-colors";

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

type ChartOption = ComposeOption<LineSeriesOption | GridComponentOption | TooltipComponentOption>;

export default function TrendChart({
  months,
  values,
  unit,
  title,
}: {
  months: string[];
  values: (number | null)[];
  unit: string;
  title: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const hasData = values.some((v) => v !== null);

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
      const accent = style.getPropertyValue("--color-accent").trim();
      const surface = style.getPropertyValue("--color-surface").trim();
      const textPrimary = style.getPropertyValue("--color-text-primary").trim();
      const textSecondary = style.getPropertyValue("--color-text-secondary").trim();
      const gridline = style.getPropertyValue("--color-gridline").trim();
      const baseline = style.getPropertyValue("--color-baseline").trim();

      return {
        grid: { left: 56, right: 16, top: 16, bottom: 32 },
        xAxis: {
          type: "category",
          data: months.map(formatMonthLabel),
          axisLine: { lineStyle: { color: baseline } },
          axisTick: { show: false },
          axisLabel: { color: textSecondary, fontSize: 11 },
        },
        yAxis: {
          type: "value",
          splitLine: { lineStyle: { color: gridline } },
          axisLabel: {
            color: textSecondary,
            fontSize: 11,
            formatter: (value: number) => formatNumber(value),
          },
        },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "line", lineStyle: { color: baseline } },
          backgroundColor: surface,
          borderColor: gridline,
          textStyle: { color: textPrimary },
          formatter: (params) => {
            const items = Array.isArray(params) ? params : [params];
            const item = items[0];
            const value = item.value as number | null;
            const label = value === null || value === undefined ? "No report" : `${formatNumber(value)} ${unit}`;
            return `<strong>${label}</strong><br/>${item.name}`;
          },
        },
        series: [
          {
            type: "line",
            data: values,
            connectNulls: false,
            symbol: "circle",
            symbolSize: 8,
            lineStyle: { width: 2, color: accent },
            itemStyle: { color: accent, borderColor: surface, borderWidth: 2 },
            areaStyle: { color: accent, opacity: 0.1 },
          },
        ],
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
  }, [months, values, unit, hasData]);

  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-text-secondary">{title}</h3>
      {!hasData ? (
        <p className="text-sm text-text-secondary">No data available for this selection.</p>
      ) : (
        <>
          <div ref={containerRef} className="h-64 w-full sm:h-72" />
          {status === "error" ? (
            <p className="mt-2 text-sm text-text-secondary">The chart isn&apos;t available in this browser. See the table below.</p>
          ) : null}
          <table className={status === "error" ? "mt-3 w-full text-sm" : "sr-only-table"}>
            <caption className="sr-only-table">{title}</caption>
            <thead>
              <tr>
                <th className="text-left font-medium text-text-secondary" scope="col">
                  Month
                </th>
                <th className="text-right font-medium text-text-secondary" scope="col">
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, i) => (
                <tr key={m}>
                  <td>{formatMonthLabel(m)}</td>
                  <td className="text-right [font-variant-numeric:tabular-nums]">
                    {values[i] === null ? "No report" : formatNumber(values[i] as number)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
