import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FabricDataSource } from "@/lib/data/fabric";
import { loadSnapshot } from "@/lib/data/snapshot";

const FABRIC_VARS = ["FABRIC_TENANT_ID", "FABRIC_CLIENT_ID", "FABRIC_CLIENT_SECRET", "FABRIC_GRAPHQL_ENDPOINT"] as const;

describe("FabricDataSource", () => {
  let originalEnv: Record<string, string | undefined>;

  beforeEach(() => {
    originalEnv = Object.fromEntries(FABRIC_VARS.map((key) => [key, process.env[key]]));
    for (const key of FABRIC_VARS) delete process.env[key];
  });

  afterEach(() => {
    for (const key of FABRIC_VARS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
  });

  it("falls back to the local snapshot, and says so, when Fabric can't be reached", async () => {
    const source = new FabricDataSource();
    const result = await source.getSnapshot();

    expect(result.fellBackToSnapshot).toBe(true);
    const expected = await loadSnapshot();
    expect(result.snapshot.fact_monthly).toHaveLength(expected.fact_monthly.length);
  });
});
