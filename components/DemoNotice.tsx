import { formatExportedAt } from "@/lib/format";

export default function DemoNotice({ exportedAt }: { exportedAt: string }) {
  return (
    <div
      className="border-b bg-surface px-4 py-2 text-sm text-text-secondary sm:px-6"
      style={{ borderColor: "var(--color-border)" }}
    >
      <span className="font-medium text-text-primary">DHIS2 public demo data.</span> Not for real decisions.
      <span className="ml-2">Last export: {formatExportedAt(exportedAt)}</span>
    </div>
  );
}
