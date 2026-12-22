import { it } from "vitest";
import { createFabricTokenFetcher } from "../lib/data/fabric/token";
import {
  fetchAllAlerts,
  fetchAllFacts,
  fetchDistricts,
  fetchElements,
  type FabricRequestOptions,
} from "../lib/data/fabric/queries";
import { buildSnapshotFromFabric } from "../lib/data/fabric/transform";
import { loadSnapshot } from "../lib/data/snapshot";

// Row counts and values from the 2026-12-22 export (see
// lib/data/__tests__/snapshot.test.ts). Fabric's gold tables refresh daily, so
// a mismatch here isn't necessarily a bug - print both numbers, never fail.
const EXPECTED = {
  facts: 5954,
  districts: 13,
  elements: 22,
  alerts: 299,
  alertStatusAlert: 3,
  boJan2025RdtPositive: 11111,
  nationalMay2026Total: 98156,
};

function compare(label: string, actual: number, expected: number) {
  if (actual === expected) {
    console.log(`  OK    ${label}: ${actual}`);
  } else {
    console.log(
      `  DIFF  ${label}: Fabric says ${actual}, the 2026-12-22 export says ${expected} (daily refresh can change this)`
    );
  }
}

it(
  "prints a live Fabric report (never prints secrets or tokens)",
  async () => {
    const tenantId = process.env.FABRIC_TENANT_ID;
    const clientId = process.env.FABRIC_CLIENT_ID;
    const clientSecret = process.env.FABRIC_CLIENT_SECRET;
    const endpoint = process.env.FABRIC_GRAPHQL_ENDPOINT;

    if (!tenantId || !clientId || !clientSecret || !endpoint) {
      console.log(
        "One or more FABRIC_* variables are missing from .env.local - nothing to check.\n" +
          "Set FABRIC_TENANT_ID, FABRIC_CLIENT_ID, FABRIC_CLIENT_SECRET and FABRIC_GRAPHQL_ENDPOINT, then re-run."
      );
      return;
    }

    const getToken = createFabricTokenFetcher({ tenantId, clientId, clientSecret });
    const opts: FabricRequestOptions = { endpoint, getToken };

    console.log("Fetching from Fabric...");
    const [facts, alerts, districts, elements] = await Promise.all([
      fetchAllFacts(opts),
      fetchAllAlerts(opts),
      fetchDistricts(opts),
      fetchElements(opts),
    ]);

    const { geo } = await loadSnapshot();
    const snapshot = buildSnapshotFromFabric({ facts, alerts, districts, elements }, geo, new Date().toISOString());

    console.log("\nRow counts:");
    compare("fact_monthly rows", snapshot.fact_monthly.length, EXPECTED.facts);
    compare("dim_district rows", snapshot.dim_district.length, EXPECTED.districts);
    compare("dim_element rows", snapshot.dim_element.length, EXPECTED.elements);
    compare("alerts rows", snapshot.alerts.length, EXPECTED.alerts);

    const alertCount = snapshot.alerts.filter((a) => a.status === "alert").length;
    compare('alerts with status "alert"', alertCount, EXPECTED.alertStatusAlert);

    console.log("\nKnown values:");
    const bo = snapshot.dim_district.find((d) => d.district === "Bo");
    const rdtPositive = snapshot.dim_element.find((e) => e.element === "Rapid diagnostic test for Malaria positive");

    if (bo && rdtPositive) {
      const boRow = snapshot.fact_monthly.find(
        (r) => r.district_id === bo.district_id && r.element_id === rdtPositive.element_id && r.month === "2025-01-01"
      );
      if (boRow) {
        compare("Bo, 2025-01, RDT positive", boRow.value ?? NaN, EXPECTED.boJan2025RdtPositive);
      } else {
        console.log("  SKIP  Bo, 2025-01, RDT positive: no row for that element_id+district_id+month");
      }

      const nationalMay2026 = snapshot.fact_monthly
        .filter((r) => r.element_id === rdtPositive.element_id && r.month === "2026-05-01")
        .reduce((sum, r) => sum + (r.value ?? 0), 0);
      compare("National total, 2026-05, RDT positive", nationalMay2026, EXPECTED.nationalMay2026Total);
    } else {
      console.log("  SKIP  Bo / RDT positive comparisons: Bo or the RDT positive element wasn't found in Fabric data");
    }

    console.log("\nDone. Nothing above is a secret or a token.");
  },
  60_000
);
