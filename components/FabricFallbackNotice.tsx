import { formatExportedAt } from "@/lib/format";

/**
 * Shown on every page (phase 5 section 5) whenever a live Fabric fetch
 * failed and the dashboard served the local snapshot file instead -
 * falling back must never be silent.
 */
export default function FabricFallbackNotice({ exportedAt }: { exportedAt: string }) {
  return (
    <div className="border-b px-4 py-2 text-xs text-text-secondary sm:px-6" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-page)" }}>
      <div className="mx-auto max-w-7xl">
        <span className="font-medium text-text-primary">{`Showing saved data from ${formatExportedAt(exportedAt)}.`}</span>{" "}
        <span>Fabric could not be reached just now.</span>
      </div>
    </div>
  );
}
