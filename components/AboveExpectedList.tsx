import Link from "next/link";
import { formatMonthLabel } from "@/lib/data/selectors";
import { formatNumber } from "@/lib/format";

export type AboveExpectedEntry = {
  districtId: string;
  district: string;
  month: string;
  value: number;
  threshold: number;
};

export default function AboveExpectedList({ entries }: { entries: AboveExpectedEntry[] }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-sm font-medium text-text-secondary">Districts above expected range</h3>
        <span className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-medium text-text-primary" style={{ border: "1px solid var(--color-alert)" }}>
          <span aria-hidden="true" className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: "var(--color-alert)" }} />
          {entries.length}
        </span>
      </div>
      <p className="mb-3 text-xs text-text-secondary">
        Above the average of up to 12 earlier months plus two standard deviations, for{" "}
        <abbr title="Rapid diagnostic test">RDT</abbr> positive cases. This does not account for season, so it is not an
        outbreak call on its own.
      </p>

      {entries.length === 0 ? (
        <p className="text-sm text-text-secondary">No districts are currently above the expected range.</p>
      ) : (
        <ul className="-mx-2 divide-y" style={{ borderColor: "var(--color-border)" }}>
          {entries.map((entry) => (
            <li
              key={`${entry.district}-${entry.month}`}
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm transition-colors hover:bg-page"
            >
              <div>
                <Link href={`/districts/${entry.districtId}`} className="font-medium text-text-primary hover:underline">
                  {entry.district}
                </Link>
                <span className="ml-2 text-text-secondary">{formatMonthLabel(entry.month)}</span>
              </div>
              <div className="text-right [font-variant-numeric:tabular-nums]">
                <div className="font-medium text-text-primary">{formatNumber(entry.value)}</div>
                <div className="text-xs text-text-secondary">
                  threshold {formatNumber(Math.round(entry.threshold))}, +{formatNumber(Math.round(entry.value - entry.threshold))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
