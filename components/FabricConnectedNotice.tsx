export default function FabricConnectedNotice() {
  return (
    <div className="border-b px-4 py-2 text-xs text-text-secondary sm:px-6" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-page)" }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className="inline-flex h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: "var(--color-delta-good)" }}
          aria-hidden="true"
        />
        <span className="font-medium text-text-primary">Connected to Microsoft Fabric.</span>
        <span>Data syncs automatically and refreshes daily.</span>
      </div>
    </div>
  );
}
