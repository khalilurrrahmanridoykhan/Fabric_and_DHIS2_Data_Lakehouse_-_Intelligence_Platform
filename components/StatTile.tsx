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
}: {
  label: string;
  value: string;
  delta?: StatDelta;
  footnote?: string;
}) {
  return (
    <div className="rounded-lg border bg-surface p-4" style={{ borderColor: "var(--color-border)" }}>
      <p className="text-sm text-text-secondary">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-text-primary">{value}</p>
      {delta ? <DeltaLine delta={delta} /> : null}
      {footnote ? <p className="mt-1 text-xs text-text-secondary">{footnote}</p> : null}
    </div>
  );
}
