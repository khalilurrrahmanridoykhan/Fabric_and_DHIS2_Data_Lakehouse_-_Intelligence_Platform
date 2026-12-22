import { formatExportedAt } from "@/lib/format";

export default function DemoNotice({ exportedAt }: { exportedAt: string }) {
  return (
    <div className="border-b px-4 py-2 text-xs text-text-secondary sm:px-6" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-accent-soft)" }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
          style={{ backgroundColor: "var(--color-accent-solid)" }}
        >
          Demo
        </span>
        <span className="font-medium text-text-primary">DHIS2 public demo data.</span>
        <span>Not for real decisions.</span>
        <span className="ml-auto">Last export: {formatExportedAt(exportedAt)}</span>
      </div>
    </div>
  );
}
