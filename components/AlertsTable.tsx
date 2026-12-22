"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ALERT_STATUS_LABELS, compareMonths, formatMonthLabel } from "@/lib/data/selectors";
import { formatNumber } from "@/lib/format";
import { toCsv } from "@/lib/csv";
import type { AlertStatus } from "@/lib/data/types";

export type EnrichedAlertRow = {
  districtId: string;
  district: string;
  month: string;
  value: number | null;
  threshold: number | null;
  status: AlertStatus;
};

type SortKey = "district" | "month" | "value" | "threshold" | "status";

const STATUS_OPTIONS: (AlertStatus | "all")[] = ["all", "alert", "normal", "no report", "not enough history"];

function compareValues(a: EnrichedAlertRow, b: EnrichedAlertRow, key: SortKey): number {
  switch (key) {
    case "district":
      return a.district.localeCompare(b.district);
    case "month":
      return compareMonths(a.month, b.month);
    case "value":
      return (a.value ?? -Infinity) - (b.value ?? -Infinity);
    case "threshold":
      return (a.threshold ?? -Infinity) - (b.threshold ?? -Infinity);
    case "status":
      return a.status.localeCompare(b.status);
  }
}

function downloadCsv(rows: EnrichedAlertRow[]) {
  const csv = toCsv(rows, [
    { header: "District", value: (r) => r.district },
    { header: "Month", value: (r) => r.month },
    { header: "Value", value: (r) => r.value ?? "" },
    { header: "Threshold", value: (r) => r.threshold ?? "" },
    { header: "Status", value: (r) => ALERT_STATUS_LABELS[r.status] },
  ]);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "malaria-alerts.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AlertsTable({
  rows,
  districts,
}: {
  rows: EnrichedAlertRow[];
  districts: { id: string; label: string }[];
}) {
  const [status, setStatus] = useState<AlertStatus | "all">("all");
  const [districtId, setDistrictId] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("month");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const statusCounts = useMemo(() => {
    const counts = new Map<AlertStatus | "all", number>([["all", rows.length]]);
    for (const r of rows) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
    return counts;
  }, [rows]);

  const filtered = useMemo(() => {
    return rows
      .filter((r) => status === "all" || r.status === status)
      .filter((r) => districtId === "all" || r.districtId === districtId)
      .sort((a, b) => (sortDir === "asc" ? compareValues(a, b, sortKey) : -compareValues(a, b, sortKey)));
  }, [rows, status, districtId, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "month" ? "desc" : "asc");
    }
  }

  function headerButton(key: SortKey, label: string, align: "left" | "right" = "left") {
    const active = key === sortKey;
    return (
      <th
        scope="col"
        className={`sticky top-0 z-10 bg-surface py-2.5 pr-4 first:pl-4 ${align === "right" ? "text-right" : "text-left"}`}
      >
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={`inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide transition-colors ${
            active ? "text-text-primary" : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {label}
          <span aria-hidden="true" className={active ? "" : "opacity-30"}>
            {sortDir === "asc" || !active ? "\u25B2" : "\u25BC"}
          </span>
        </button>
      </th>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Status</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
            {STATUS_OPTIONS.map((s) => {
              const active = s === status;
              const label = s === "all" ? "All" : ALERT_STATUS_LABELS[s];
              const count = statusCounts.get(s) ?? 0;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  aria-pressed={active}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors"
                  style={{
                    borderColor: active ? "var(--color-accent)" : "var(--color-border)",
                    backgroundColor: active ? "var(--color-accent-soft)" : "var(--color-surface)",
                    color: active ? "var(--color-text-primary)" : "var(--color-text-secondary)",
                  }}
                >
                  {s === "alert" ? (
                    <span aria-hidden="true" className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: "var(--color-alert)" }} />
                  ) : null}
                  {label}
                  <span className="text-xs">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col">
            <label htmlFor="alerts-district" className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
              District
            </label>
            <select
              id="alerts-district"
              className="ui-select rounded-lg border bg-surface px-3 py-2 text-sm font-medium text-text-primary shadow-sm"
              style={{ borderColor: "var(--color-border)" }}
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
            >
              <option value="all">All districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => downloadCsv(filtered)}
            className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-90"
            style={{ backgroundColor: "var(--color-accent-solid)" }}
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none">
              <path
                d="M8 1.5v8m0 0L5 6.5M8 9.5l3-3M2.5 11.5v1.6a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1.6"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            CSV ({filtered.length})
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-surface shadow-sm" style={{ borderColor: "var(--color-border)" }}>
        <div className="max-h-[34rem] min-w-0 overflow-auto">
          <table className="w-full min-w-[32rem] table-fixed text-sm">
            <colgroup>
              <col className="w-[26%]" />
              <col className="w-[18%]" />
              <col className="w-[16%]" />
              <col className="w-[16%]" />
              <col className="w-[24%]" />
            </colgroup>
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--color-border)" }}>
                {headerButton("district", "District")}
                {headerButton("month", "Month")}
                {headerButton("value", "Value", "right")}
                {headerButton("threshold", "Threshold", "right")}
                {headerButton("status", "Status")}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--color-border)" }}>
              {filtered.map((r) => (
                <tr key={`${r.districtId}-${r.month}`} className="transition-colors even:bg-page/50 hover:bg-accent-soft/60">
                  <td
                    className="truncate py-2.5 pr-4 pl-4"
                    style={{ boxShadow: r.status === "alert" ? "inset 3px 0 0 var(--color-alert)" : undefined }}
                  >
                    <Link href={`/districts/${r.districtId}`} className="font-medium text-text-primary hover:underline">
                      {r.district}
                    </Link>
                  </td>
                  <td className="truncate py-2.5 pr-4 text-text-secondary">{formatMonthLabel(r.month)}</td>
                  <td className="truncate py-2.5 pr-4 text-right text-text-primary [font-variant-numeric:tabular-nums]">
                    {r.value === null ? "\u2014" : formatNumber(r.value)}
                  </td>
                  <td className="truncate py-2.5 pr-4 text-right text-text-secondary [font-variant-numeric:tabular-nums]">
                    {r.threshold === null ? "\u2014" : formatNumber(Math.round(r.threshold))}
                  </td>
                  <td className="truncate py-2.5 pr-4">
                    {r.status === "alert" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                        <span
                          aria-hidden="true"
                          className="inline-block h-2 w-2 rounded-sm"
                          style={{ backgroundColor: "var(--color-alert)" }}
                        />
                        {ALERT_STATUS_LABELS[r.status]}
                      </span>
                    ) : (
                      <span className="text-text-secondary">{ALERT_STATUS_LABELS[r.status]}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 ? <p className="px-4 py-6 text-center text-sm text-text-secondary">No rows match these filters.</p> : null}
      </div>
    </div>
  );
}
