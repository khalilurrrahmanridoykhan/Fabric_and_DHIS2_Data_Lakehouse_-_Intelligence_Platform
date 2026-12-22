import { describe, expect, it } from "vitest";
import { loadSnapshot } from "@/lib/data/snapshot";
import { geoFeatureIdsMatchDistricts } from "@/lib/data/selectors";

describe("loadSnapshot", () => {
  it("loads and validates data/snapshot.json against the Zod schema", async () => {
    const snapshot = await loadSnapshot();
    expect(snapshot.fact_monthly.length).toBeGreaterThan(0);
  });

  it("matches the row counts from the 2026-12-22 export", async () => {
    const snapshot = await loadSnapshot();
    expect(snapshot.fact_monthly).toHaveLength(5954);
    expect(snapshot.dim_district).toHaveLength(13);
    expect(snapshot.dim_element).toHaveLength(22);
    expect(snapshot.alerts).toHaveLength(299);
  });

  it("splits fact_monthly into 5,084 reported and 870 not reported rows", async () => {
    const snapshot = await loadSnapshot();
    const reported = snapshot.fact_monthly.filter((r) => r.is_reported);
    const notReported = snapshot.fact_monthly.filter((r) => !r.is_reported);
    expect(reported).toHaveLength(5084);
    expect(notReported).toHaveLength(870);
  });

  it("has the expected alert status breakdown", async () => {
    const snapshot = await loadSnapshot();
    const counts: Record<string, number> = {};
    for (const a of snapshot.alerts) counts[a.status] = (counts[a.status] ?? 0) + 1;
    expect(counts).toEqual({
      alert: 3,
      normal: 204,
      "no report": 14,
      "not enough history": 78,
    });
  });

  it("has exactly the three expected alert rows", async () => {
    const snapshot = await loadSnapshot();
    const byName = (id: string) => snapshot.dim_district.find((d) => d.district_id === id)?.district;

    const alerts = snapshot.alerts
      .filter((a) => a.status === "alert")
      .map((a) => ({ district: byName(a.district_id), month: a.month, value: a.value }))
      .sort((a, b) => (a.district! < b.district! ? -1 : 1));

    expect(alerts).toEqual([
      { district: "Bombali", month: "2026-05-01", value: 8941 },
      { district: "Kambia", month: "2025-09-01", value: 4761 },
      { district: "Western Area", month: "2026-05-01", value: 9317 },
    ]);
  });

  it("has Bo, 2025-01, RDT positive = 11,111", async () => {
    const snapshot = await loadSnapshot();
    const bo = snapshot.dim_district.find((d) => d.district === "Bo");
    const rdtPositive = snapshot.dim_element.find(
      (e) => e.element === "Rapid diagnostic test for Malaria positive"
    );
    expect(bo).toBeDefined();
    expect(rdtPositive).toBeDefined();

    const row = snapshot.fact_monthly.find(
      (r) => r.district_id === bo!.district_id && r.element_id === rdtPositive!.element_id && r.month === "2025-01-01"
    );
    expect(row?.value).toBe(11111);
    expect(row?.is_reported).toBe(true);
  });

  it("has all 13 GeoJSON features matching a district", async () => {
    const snapshot = await loadSnapshot();
    expect(snapshot.geo.features).toHaveLength(13);
    expect(geoFeatureIdsMatchDistricts(snapshot)).toBe(true);
  });
});
