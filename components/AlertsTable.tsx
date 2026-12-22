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
      <th scope="col" className={`py-2 pr-4 ${align === "right" ? "text-right" : "text-left"}`}>
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className="inline-flex items-center gap-1 font-medium text-text-secondary hover:text-text-primary"
        >
          {label}
          {active ? <span aria-hidden="true">{sortDir === "asc" ? "\u25B2" : "\u25BC"}</span> : null}
        </button>
      </th>
    );
  }

  const selectClass = "rounded border bg-surface px-2 py-1.5 text-sm text-text-primary";
  const selectStyle = { borderColor: "var(--color-border)" };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="flex flex-col">
          <label htmlFor="alerts-status" className="mb-1 text-sm text-text-secondary">
            Status
          </label>
          <select
            id="alerts-status"
            className={selectClass}
            style={selectStyle}
            value={status}
            onChange={(e) => setStatus(e.target.value as AlertStatus | "all")}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All statuses" : ALERT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col">
          <label htmlFor="alerts-district" className="mb-1 text-sm text-text-secondary">
            District
          </label>
          <select
            id="alerts-district"
            className={selectClass}
            style={selectStyle}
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
          className="rounded border px-3 py-1.5 text-sm text-text-primary hover:bg-page"
          style={selectStyle}
        >
          Download CSV ({filtered.length} rows)
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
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
              <tr key={`${r.districtId}-${r.month}`}>
                <td className="py-2 pr-4">
                  <Link href={`/districts/${r.districtId}`} className="text-text-primary hover:underline">
                    {r.district}
                  </Link>
                </td>
                <td className="py-2 pr-4">{formatMonthLabel(r.month)}</td>
                <td className="py-2 pr-4 text-right [font-variant-numeric:tabular-nums]">
                  {r.value === null ? "\u2014" : formatNumber(r.value)}
                </td>
                <td className="py-2 pr-4 text-right [font-variant-numeric:tabular-nums]">
                  {r.threshold === null ? "\u2014" : formatNumber(Math.round(r.threshold))}
                </td>
                <td className="py-2">
                  {r.status === "alert" ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                      <span
                        aria-hidden="true"
                        className="inline-block h-2.5 w-2.5 rounded-sm"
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
        {filtered.length === 0 ? <p className="py-4 text-sm text-text-secondary">No rows match these filters.</p> : null}
      </div>
    </div>
  );
}
