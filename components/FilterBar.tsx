"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatMonthLabel } from "@/lib/data/selectors";

type Option = { id: string; label: string };

export default function FilterBar({
  elements,
  months,
  districts,
  selection,
}: {
  elements: (Option & { category: string })[];
  months: string[];
  districts: Option[];
  selection: { elementId: string; month: string; districtId?: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setParam(key: string, value: string | undefined) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const malariaElements = elements.filter((e) => e.category === "Malaria");
  const ancElements = elements.filter((e) => e.category === "ANC");
  const monthsNewestFirst = [...months].reverse();

  const selectClass = "w-full min-w-0 rounded border bg-surface px-2 py-1.5 text-sm text-text-primary";
  const selectStyle = { borderColor: "var(--color-border)" };
  const labelClass = "flex min-w-0 flex-1 flex-col basis-full sm:basis-48";

  return (
    <div
      className="flex flex-wrap items-end gap-4 border-b bg-page px-4 py-3 sm:px-6"
      style={{ borderColor: "var(--color-border)" }}
    >
      <label className={labelClass}>
        <span className="mb-1 text-sm text-text-secondary">Element</span>
        <select
          className={selectClass}
          style={selectStyle}
          value={selection.elementId}
          onChange={(e) => setParam("element", e.target.value)}
        >
          <optgroup label="Malaria">
            {malariaElements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="ANC">
            {ancElements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </optgroup>
        </select>
      </label>

      <label className={labelClass}>
        <span className="mb-1 text-sm text-text-secondary">Month</span>
        <select
          className={selectClass}
          style={selectStyle}
          value={selection.month}
          onChange={(e) => setParam("month", e.target.value)}
        >
          {monthsNewestFirst.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
      </label>

      <label className={labelClass}>
        <span className="mb-1 text-sm text-text-secondary">District</span>
        <select
          className={selectClass}
          style={selectStyle}
          value={selection.districtId ?? ""}
          onChange={(e) => setParam("district", e.target.value || undefined)}
        >
          <option value="">All districts (national)</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
