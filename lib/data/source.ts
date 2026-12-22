import { connection } from "next/server";
import type { Snapshot } from "./types";

export type SnapshotResult = {
  snapshot: Snapshot;
  /** True when the primary source failed on this call and `snapshot` is the
   * local data/snapshot.json file instead (phase 5 section 5). Always false
   * for DATA_SOURCE=snapshot, since there's nothing to fall back from. */
  fellBackToSnapshot: boolean;
};

/**
 * One interface for every place the dashboard gets its data from.
 * Pages and components depend on this, never on `snapshot.ts` or
 * `fabric.ts` directly, so switching DATA_SOURCE changes nothing else.
 */
export interface DataSource {
  getSnapshot(): Promise<SnapshotResult>;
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
 *
 * `connection()` forces every caller onto request-time rendering: plain
 * `fs.readFile` (snapshot mode) and a live Fabric fetch that misses the
 * prerender window both get baked into the static build otherwise, so a
 * runtime DATA_SOURCE=fabric or a Fabric outage would never be reflected
 * on statically-prerendered routes like /about and /alerts.
 */
export async function getDataSource(): Promise<DataSource> {
  await connection();
  if (cached) return cached;

  const mode = getDataSourceMode();
  if (mode === "fabric") {
    const { FabricDataSource } = await import("./fabric");
    cached = new FabricDataSource();
    return cached;
  }

  const { SnapshotDataSource } = await import("./snapshot");
  cached = new SnapshotDataSource();
  return cached;
}
