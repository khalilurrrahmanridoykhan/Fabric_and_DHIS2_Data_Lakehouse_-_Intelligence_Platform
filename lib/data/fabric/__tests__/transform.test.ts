import { describe, expect, it } from "vitest";
import { buildSnapshotFromFabric, toPlainMonth } from "@/lib/data/fabric/transform";
import type { DistrictFeatureCollection } from "@/lib/data/types";

const emptyGeo: DistrictFeatureCollection = { type: "FeatureCollection", features: [] };

function raw(overrides: Partial<Parameters<typeof buildSnapshotFromFabric>[0]> = {}) {
  return {
    facts: [{ element_id: "e1", district_id: "d1", month: "2025-09-01T00:00:00Z", value: 10, is_reported: true }],
    alerts: [],
    districts: [{ district_id: "d1", district: "Bo" }],
    elements: [{ element_id: "e1", element: "RDT positive", category: "Malaria" }],
    ...overrides,
  };
}

describe("toPlainMonth", () => {
  it("converts a Fabric ISO datetime to a plain YYYY-MM-DD string", () => {
    expect(toPlainMonth("2025-09-01T00:00:00Z")).toBe("2025-09-01");
  });
});

describe("buildSnapshotFromFabric", () => {
  it("converts raw rows into a valid Snapshot", () => {
    const snapshot = buildSnapshotFromFabric(raw(), emptyGeo, "2026-12-23T00:00:00.000Z");
    expect(snapshot.fact_monthly).toEqual([
      { element_id: "e1", district_id: "d1", month: "2025-09-01", value: 10, is_reported: true },
    ]);
    expect(snapshot.meta.source).toBe("Fabric GraphQL (gql_health)");
  });

  it("throws on zero fact rows", () => {
    expect(() => buildSnapshotFromFabric(raw({ facts: [] }), emptyGeo, "2026-12-23T00:00:00.000Z")).toThrow(
      /zero fact rows/
    );
  });

  it("throws on zero districts", () => {
    expect(() => buildSnapshotFromFabric(raw({ districts: [] }), emptyGeo, "2026-12-23T00:00:00.000Z")).toThrow(
      /zero districts/
    );
  });

  it("throws on a duplicate element_id+district_id+month key in fact_monthly", () => {
    const dupeFacts = [
      { element_id: "e1", district_id: "d1", month: "2025-09-01T00:00:00Z", value: 10, is_reported: true },
      { element_id: "e1", district_id: "d1", month: "2025-09-01T00:00:00Z", value: 11, is_reported: true },
    ];
    expect(() => buildSnapshotFromFabric(raw({ facts: dupeFacts }), emptyGeo, "2026-12-23T00:00:00.000Z")).toThrow(
      /duplicate element_id\+district_id\+month key/
    );
  });

  it("throws on a duplicate key in alerts", () => {
    const dupeAlerts = [
      {
        element_id: "e1",
        district_id: "d1",
        month: "2025-09-01T00:00:00Z",
        value: 10,
        n_prior: 6,
        mean_prior: 5,
        sd_prior: 1,
        threshold: 8,
        status: "normal",
      },
      {
        element_id: "e1",
        district_id: "d1",
        month: "2025-09-01T00:00:00Z",
        value: 10,
        n_prior: 6,
        mean_prior: 5,
        sd_prior: 1,
        threshold: 8,
        status: "normal",
      },
    ];
    expect(() => buildSnapshotFromFabric(raw({ alerts: dupeAlerts }), emptyGeo, "2026-12-23T00:00:00.000Z")).toThrow(
      /duplicate element_id\+district_id\+month key/
    );
  });
});
