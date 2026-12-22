export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatSignedNumber(value: number): string {
  if (value === 0) return "0";
  const sign = value > 0 ? "+" : "\u2212";
  return `${sign}${formatNumber(Math.abs(value))}`;
}

export function formatSignedPercentPoints(value: number, digits = 1): string {
  if (value === 0) return "0pp";
  const sign = value > 0 ? "+" : "\u2212";
  return `${sign}${(Math.abs(value) * 100).toFixed(digits)}pp`;
}

/** `meta.exported_at` is a full ISO timestamp with an offset, so Date() parses it
 * unambiguously; rendered back in UTC so the page reads the same wherever it runs. */
export function formatExportedAt(iso: string): string {
  const formatted = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
  return `${formatted} UTC`;
}
