import { formatSignedNumber, formatSignedPercentPoints } from "@/lib/format";

export type StatDelta =
  | { kind: "number"; change: number; favorable: "up" | "down"; note?: string }
  | { kind: "percentPoints"; change: number; favorable: "up" | "down"; note?: string };

function DeltaLine({ delta }: { delta: StatDelta }) {
  if (delta.change === 0) {
    return <p className="mt-1 text-xs text-text-secondary">No change from last month{delta.note ? ` (${delta.note})` : ""}</p>;
  }

  const isUp = delta.change > 0;
  const isFavorable = (delta.favorable === "up") === isUp;
  const formatted = delta.kind === "percentPoints" ? formatSignedPercentPoints(delta.change) : formatSignedNumber(delta.change);
  const arrow = isUp ? "\u25B2" : "\u25BC";

  return (
    <p className={`mt-1 text-xs ${isFavorable ? "text-[color:var(--color-delta-good)]" : "text-text-secondary"}`}>
      <span aria-hidden="true">{arrow}</span> {formatted} vs last month
      {delta.note ? ` (${delta.note})` : ""}
    </p>
  );
}

export default function StatTile({
  label,
  value,
  delta,
  footnote,
  tone = "accent",
}: {
  label: string;
  value: string;
  delta?: StatDelta;
  footnote?: string;
  /** Color of the tile's top accent bar. "alert" for the one tile tied to the alert rule. */
  tone?: "accent" | "alert";
}) {
  return (
    <div
      className="overflow-hidden rounded-xl border bg-surface shadow-sm"
      style={{ borderColor: "var(--color-border)" }}
    >
      <div className="h-1" style={{ backgroundColor: tone === "alert" ? "var(--color-alert)" : "var(--color-accent)" }} aria-hidden="true" />
      <div className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">{label}</p>
        <p className="mt-1.5 text-[1.75rem] font-semibold leading-none tracking-tight text-text-primary [font-variant-numeric:tabular-nums]">
          {value}
        </p>
        {delta ? <DeltaLine delta={delta} /> : null}
        {footnote ? <p className="mt-1.5 text-xs text-text-secondary">{footnote}</p> : null}
      </div>
    </div>
  );
}
