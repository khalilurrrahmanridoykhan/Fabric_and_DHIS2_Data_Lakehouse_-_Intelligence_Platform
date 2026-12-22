import type { Snapshot } from "./types";

/**
 * One interface for every place the dashboard gets its data from.
 * Pages and components depend on this, never on `snapshot.ts` or
 * `fabric.ts` directly, so switching DATA_SOURCE changes nothing else.
 */
export interface DataSource {
  getSnapshot(): Promise<Snapshot>;
}

export type DataSourceMode = "snapshot" | "fabric";

export function getDataSourceMode(): DataSourceMode {
  const raw = process.env.DATA_SOURCE;
  if (raw === "fabric") return "fabric";
  return "snapshot";
}

let cached: DataSource | undefined;

/**
 * Resolves the active DataSource from DATA_SOURCE. Server-only: both
 * implementations read local state (a file, or a server-side token/cache)
 * that must never reach the client.
 */
export async function getDataSource(): Promise<DataSource> {
  if (cached) return cached;

  const mode = getDataSourceMode();
  if (mode === "fabric") {
    // Phase 5: implemented in ./fabric.ts, wired in once gql_health exists.
    throw new Error(
      "DATA_SOURCE=fabric is not implemented yet (phase 5). Set DATA_SOURCE=snapshot or leave it unset."
    );
  }

  const { SnapshotDataSource } = await import("./snapshot");
  cached = new SnapshotDataSource();
  return cached;
}
