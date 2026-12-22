import "server-only";
import { loadSnapshot } from "./snapshot";
import { createFabricTokenFetcher, type TokenFetcher } from "./fabric/token";
import { fetchAllAlerts, fetchAllFacts, fetchDistricts, fetchElements, type FabricRequestOptions } from "./fabric/queries";
import { buildSnapshotFromFabric } from "./fabric/transform";
import type { DataSource, SnapshotResult } from "./source";
import type { Snapshot } from "./types";

const ONE_HOUR_MS = 60 * 60 * 1000;

type FabricEnv = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  endpoint: string;
};

function readFabricEnv(): FabricEnv {
  const tenantId = process.env.FABRIC_TENANT_ID;
  const clientId = process.env.FABRIC_CLIENT_ID;
  const clientSecret = process.env.FABRIC_CLIENT_SECRET;
  const endpoint = process.env.FABRIC_GRAPHQL_ENDPOINT;
  if (!tenantId || !clientId || !clientSecret || !endpoint) {
    throw new Error("DATA_SOURCE=fabric but one or more FABRIC_* environment variables are missing");
  }
  return { tenantId, clientId, clientSecret, endpoint };
}

/**
 * Live Fabric GraphQL mode (phase 5). Caches the combined result for one
 * hour (section 5: the source data changes at most daily). On any failure -
 * missing config, a network error, a timeout, a GraphQL `errors` array, or
 * data that fails validation - logs the reason (never a secret) and falls
 * back to data/snapshot.json, which the caller surfaces to every page per
 * `SnapshotResult.fellBackToSnapshot`. Never fails silently.
 */
export class FabricDataSource implements DataSource {
  private cache: { snapshot: Snapshot; fetchedAtMs: number } | undefined;
  private tokenFetcher: TokenFetcher | undefined;

  private getTokenFetcher(env: FabricEnv): TokenFetcher {
    if (!this.tokenFetcher) {
      this.tokenFetcher = createFabricTokenFetcher(env);
    }
    return this.tokenFetcher;
  }

  private async fetchFromFabric(): Promise<Snapshot> {
    const env = readFabricEnv();
    const opts: FabricRequestOptions = { endpoint: env.endpoint, getToken: this.getTokenFetcher(env) };

    const [facts, alerts, districts, elements] = await Promise.all([
      fetchAllFacts(opts),
      fetchAllAlerts(opts),
      fetchDistricts(opts),
      fetchElements(opts),
    ]);

    // District borders aren't in the gold tables (section 4) - keep reading
    // `geo` from the local snapshot file in both the success and the
    // fallback path.
    const { geo } = await loadSnapshot();
    return buildSnapshotFromFabric({ facts, alerts, districts, elements }, geo, new Date().toISOString());
  }

  async getSnapshot(): Promise<SnapshotResult> {
    const now = Date.now();
    if (this.cache && now - this.cache.fetchedAtMs < ONE_HOUR_MS) {
      return { snapshot: this.cache.snapshot, fellBackToSnapshot: false };
    }

    try {
      const snapshot = await this.fetchFromFabric();
      this.cache = { snapshot, fetchedAtMs: now };
      return { snapshot, fellBackToSnapshot: false };
    } catch (err) {
      console.error(`[fabric] falling back to data/snapshot.json: ${err instanceof Error ? err.message : String(err)}`);
      const snapshot = await loadSnapshot();
      return { snapshot, fellBackToSnapshot: true };
    }
  }
}
