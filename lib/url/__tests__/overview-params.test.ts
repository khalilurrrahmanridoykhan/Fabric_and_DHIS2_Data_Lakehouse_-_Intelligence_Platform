import { describe, expect, it } from "vitest";
import { resolveOverviewSelection } from "@/lib/url/overview-params";
import type { Snapshot } from "@/lib/data/types";

function makeSnapshot(): Snapshot {
  return {
    meta: { source: "test", exported_at: "2026-01-01T00:00:00+00:00" },
    dim_district: [
      { district_id: "d1", district: "Bo" },
      { district_id: "d2", district: "Kambia" },
    ],
    dim_element: [
      { element_id: "pos", element: "Rapid diagnostic test for Malaria positive", category: "Malaria" },
      { element_id: "neg", element: "Rapid diagnostic test for Malaria negative", category: "Malaria" },
    ],
    fact_monthly: [
      { element_id: "pos", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
      { element_id: "pos", district_id: "d1", month: "2025-02-01", value: 20, is_reported: true },
      { element_id: "neg", district_id: "d1", month: "2025-01-01", value: 5, is_reported: true },
    ],
    alerts: [],
    geo: { type: "FeatureCollection", features: [] },
  };
}

describe("resolveOverviewSelection", () => {
  it("defaults to the main RDT positive element and its latest month, national scope", () => {
    const result = resolveOverviewSelection(makeSnapshot(), {});
    expect(result.elementId).toBe("pos");
    expect(result.month).toBe("2025-02-01");
    expect(result.districtId).toBeUndefined();
  });

  it("honors a valid element/month/district in the query string", () => {
    const result = resolveOverviewSelection(makeSnapshot(), { element: "neg", month: "2025-01-01", district: "d2" });
    expect(result).toEqual({ elementId: "neg", month: "2025-01-01", districtId: "d2" });
  });

  it("falls back to defaults for an unknown element id instead of erroring", () => {
    const result = resolveOverviewSelection(makeSnapshot(), { element: "does-not-exist" });
    expect(result.elementId).toBe("pos");
  });

  it("falls back to defaults for a malformed month", () => {
    const result = resolveOverviewSelection(makeSnapshot(), { element: "pos", month: "not-a-month" });
    expect(result.month).toBe("2025-02-01");
  });

  it("falls back to defaults for an unknown district id", () => {
    const result = resolveOverviewSelection(makeSnapshot(), { district: "nope" });
    expect(result.districtId).toBeUndefined();
  });

  it("falls back when the requested month has no rows for the newly chosen element", () => {
    // "neg" only has data for 2025-01-01, so an out-of-range month for it should fall back.
    const result = resolveOverviewSelection(makeSnapshot(), { element: "neg", month: "2025-02-01" });
    expect(result.month).toBe("2025-01-01");
  });

  it("ignores array-valued query params (duplicated keys) and falls back to defaults", () => {
    const result = resolveOverviewSelection(makeSnapshot(), { element: ["pos", "neg"] });
    expect(result.elementId).toBe("pos");
  });
});
