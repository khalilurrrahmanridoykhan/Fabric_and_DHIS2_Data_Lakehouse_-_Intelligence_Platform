import { describe, expect, it } from "vitest";
import {
  alertMonthsForDistrict,
  allMonths,
  compareMonthTotals,
  compareMonths,
  districtThresholdSeries,
  elementMonths,
  findDistrictByName,
  findElementByName,
  formatMonthLabel,
  isTreatmentElement,
  latestMonthForElement,
  monthlySeries,
  nationalRdtPositivityRate,
  nationalTotal,
  parseMonth,
  rdtPositivityRate,
  reportedMonths,
  sortAlertsNewestFirst,
  toPublicGeoJson,
} from "@/lib/data/selectors";
import type { AlertRow, DimDistrict, DimElement, FactRow } from "@/lib/data/types";

describe("parseMonth / compareMonths / formatMonthLabel", () => {
  it("parses YYYY-MM-DD by splitting the string, not with Date()", () => {
    expect(parseMonth("2025-01-01")).toEqual({ year: 2025, month: 1 });
    expect(parseMonth("2026-12-01")).toEqual({ year: 2026, month: 12 });
  });

  it("compares months lexicographically", () => {
    expect(compareMonths("2025-01-01", "2025-02-01")).toBeLessThan(0);
    expect(compareMonths("2025-02-01", "2025-01-01")).toBeGreaterThan(0);
    expect(compareMonths("2025-01-01", "2025-01-01")).toBe(0);
  });

  it("formats a month label", () => {
    expect(formatMonthLabel("2025-01-01")).toBe("Jan 2025");
    expect(formatMonthLabel("2026-12-01")).toBe("Dec 2026");
  });
});

describe("findElementByName / findDistrictByName", () => {
  const elements: DimElement[] = [
    { element_id: "e1", element: "Rapid diagnostic test for Malaria positive", category: "Malaria" },
  ];
  const districts: DimDistrict[] = [{ district_id: "d1", district: "Bo" }];

  it("finds by exact name", () => {
    expect(findElementByName(elements, "Rapid diagnostic test for Malaria positive").element_id).toBe("e1");
    expect(findDistrictByName(districts, "Bo").district_id).toBe("d1");
  });

  it("throws rather than guessing an id when the name is not found", () => {
    expect(() => findElementByName(elements, "Nonexistent element")).toThrow();
    expect(() => findDistrictByName(districts, "Nonexistent district")).toThrow();
  });
});

describe("isTreatmentElement", () => {
  it("matches the two treatment-element families", () => {
    expect(isTreatmentElement({ element_id: "x", element: "Malaria treated at PHU <5yrs", category: "Malaria" })).toBe(true);
    expect(isTreatmentElement({ element_id: "x", element: "Malaria treated in community >5yrs", category: "Malaria" })).toBe(true);
    expect(isTreatmentElement({ element_id: "x", element: "IDSR Malaria", category: "Malaria" })).toBe(false);
  });
});

describe("latestMonthForElement", () => {
  it("picks the latest reported month for the element, ignoring other elements and unreported rows", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
      { element_id: "e1", district_id: "d1", month: "2025-03-01", value: null, is_reported: false },
      { element_id: "e1", district_id: "d1", month: "2025-02-01", value: 20, is_reported: true },
      { element_id: "e2", district_id: "d1", month: "2025-06-01", value: 99, is_reported: true },
    ];
    expect(latestMonthForElement(rows, "e1")).toBe("2025-02-01");
  });

  it("returns undefined when nothing is reported for the element", () => {
    const rows: FactRow[] = [{ element_id: "e1", district_id: "d1", month: "2025-01-01", value: null, is_reported: false }];
    expect(latestMonthForElement(rows, "e1")).toBeUndefined();
  });
});

describe("nationalTotal (rules 1-3: missing is not zero; sum only reporting districts)", () => {
  const rows: FactRow[] = [
    { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
    { element_id: "e1", district_id: "d2", month: "2025-01-01", value: 20, is_reported: true },
    { element_id: "e1", district_id: "d3", month: "2025-01-01", value: null, is_reported: false },
    { element_id: "e2", district_id: "d4", month: "2025-01-01", value: 1000, is_reported: true },
  ];

  it("sums only districts that reported, and reports how many of the total did", () => {
    const result = nationalTotal(rows, "e1", "2025-01-01", 3);
    expect(result.total).toBe(30);
    expect(result.reportingCount).toBe(2);
    expect(result.totalDistricts).toBe(3);
    expect(result.reportingDistrictIds.sort()).toEqual(["d1", "d2"]);
  });

  it("never adds a different element into the total", () => {
    const result = nationalTotal(rows, "e1", "2025-01-01", 3);
    expect(result.total).not.toBe(1030);
  });
});

describe("compareMonthTotals (rule 4: compare only districts that reported in both months)", () => {
  it("restricts the comparison to the common reporting set and flags partial comparisons", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2025-02-01", value: 15, is_reported: true },
      { element_id: "e1", district_id: "d2", month: "2025-02-01", value: 25, is_reported: true },
      // d2 did not report in January
      { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
      { element_id: "e1", district_id: "d2", month: "2025-01-01", value: null, is_reported: false },
    ];

    const result = compareMonthTotals(rows, "e1", "2025-02-01", "2025-01-01");
    expect(result.comparableDistrictIds).toEqual(["d1"]);
    expect(result.currentTotal).toBe(15);
    expect(result.previousTotal).toBe(10);
    expect(result.change).toBe(5);
    expect(result.isPartial).toBe(true);
  });

  it("is not partial when the same districts reported in both months", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2025-02-01", value: 15, is_reported: true },
      { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
    ];
    const result = compareMonthTotals(rows, "e1", "2025-02-01", "2025-01-01");
    expect(result.isPartial).toBe(false);
    expect(result.change).toBe(5);
  });

  it("returns null change when there is no common reporting district", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2025-02-01", value: 15, is_reported: true },
      { element_id: "e1", district_id: "d2", month: "2025-01-01", value: 10, is_reported: true },
    ];
    const result = compareMonthTotals(rows, "e1", "2025-02-01", "2025-01-01");
    expect(result.comparableDistrictIds).toEqual([]);
    expect(result.change).toBeNull();
  });
});

describe("rdtPositivityRate (rule 5)", () => {
  const rows: FactRow[] = [
    { element_id: "pos", district_id: "d1", month: "2025-01-01", value: 30, is_reported: true },
    { element_id: "neg", district_id: "d1", month: "2025-01-01", value: 70, is_reported: true },
    { element_id: "pos", district_id: "d2", month: "2025-01-01", value: 40, is_reported: true },
    { element_id: "neg", district_id: "d2", month: "2025-01-01", value: null, is_reported: false },
  ];

  it("computes positive / (positive + negative) when both are reported", () => {
    expect(rdtPositivityRate(rows, "pos", "neg", "d1", "2025-01-01")).toBeCloseTo(0.3);
  });

  it("returns null when only one of the two is reported", () => {
    expect(rdtPositivityRate(rows, "pos", "neg", "d2", "2025-01-01")).toBeNull();
  });

  it("returns null when there is no row at all for that district/month", () => {
    expect(rdtPositivityRate(rows, "pos", "neg", "d3", "2025-01-01")).toBeNull();
  });
});

describe("alert status labels (rule 8: never call it an outbreak)", () => {
  it("sorts alerts newest month first", () => {
    const alerts: AlertRow[] = [
      { element_id: "e", district_id: "d", month: "2025-01-01", value: 1, n_prior: 3, mean_prior: 1, sd_prior: 1, threshold: 1, status: "alert" },
      { element_id: "e", district_id: "d", month: "2026-05-01", value: 1, n_prior: 3, mean_prior: 1, sd_prior: 1, threshold: 1, status: "alert" },
    ];
    expect(sortAlertsNewestFirst(alerts).map((a) => a.month)).toEqual(["2026-05-01", "2025-01-01"]);
  });
});

describe("allMonths", () => {
  it("returns distinct months sorted ascending", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2025-03-01", value: 1, is_reported: true },
      { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 1, is_reported: true },
      { element_id: "e1", district_id: "d2", month: "2025-01-01", value: 1, is_reported: true },
    ];
    expect(allMonths(rows)).toEqual(["2025-01-01", "2025-03-01"]);
  });
});

describe("elementMonths", () => {
  it("only counts months where that element has a fact row, not every month in the snapshot", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2024-12-01", value: 1, is_reported: true },
      { element_id: "e2", district_id: "d1", month: "2025-01-01", value: 1, is_reported: true },
      { element_id: "e2", district_id: "d2", month: "2025-02-01", value: 1, is_reported: true },
    ];
    expect(elementMonths(rows, "e2")).toEqual(["2025-01-01", "2025-02-01"]);
  });
});

describe("nationalRdtPositivityRate", () => {
  it("aggregates positive and negative across districts before dividing", () => {
    const rows: FactRow[] = [
      { element_id: "pos", district_id: "d1", month: "2025-01-01", value: 30, is_reported: true },
      { element_id: "neg", district_id: "d1", month: "2025-01-01", value: 70, is_reported: true },
      { element_id: "pos", district_id: "d2", month: "2025-01-01", value: 10, is_reported: true },
      { element_id: "neg", district_id: "d2", month: "2025-01-01", value: 10, is_reported: true },
      // d3 only reported positive, so it is excluded entirely
      { element_id: "pos", district_id: "d3", month: "2025-01-01", value: 999, is_reported: true },
    ];
    const result = nationalRdtPositivityRate(rows, "pos", "neg", "2025-01-01");
    expect(result.districtsUsed).toBe(2);
    expect(result.rate).toBeCloseTo(40 / 120);
  });

  it("returns a null rate when no district has both", () => {
    const rows: FactRow[] = [{ element_id: "pos", district_id: "d1", month: "2025-01-01", value: 30, is_reported: true }];
    expect(nationalRdtPositivityRate(rows, "pos", "neg", "2025-01-01").rate).toBeNull();
  });
});

describe("monthlySeries (rule 1: a missing report is null, not zero)", () => {
  const rows: FactRow[] = [
    { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
    { element_id: "e1", district_id: "d2", month: "2025-01-01", value: 20, is_reported: true },
    { element_id: "e1", district_id: "d1", month: "2025-02-01", value: null, is_reported: false },
    { element_id: "e1", district_id: "d2", month: "2025-02-01", value: null, is_reported: false },
  ];
  const months = ["2025-01-01", "2025-02-01"];

  it("sums districts nationally per month, null when none reported", () => {
    expect(monthlySeries(rows, "e1", months)).toEqual([30, null]);
  });

  it("reads a single district's own value, null when it didn't report", () => {
    expect(monthlySeries(rows, "e1", months, "d1")).toEqual([10, null]);
  });
});

describe("reportedMonths", () => {
  it("flags each month true/false for whether the district reported", () => {
    const rows: FactRow[] = [
      { element_id: "e1", district_id: "d1", month: "2025-01-01", value: 10, is_reported: true },
      { element_id: "e1", district_id: "d1", month: "2025-02-01", value: null, is_reported: false },
    ];
    expect(reportedMonths(rows, "e1", "d1", ["2025-01-01", "2025-02-01", "2025-03-01"])).toEqual([true, false, false]);
  });
});

describe("districtThresholdSeries / alertMonthsForDistrict", () => {
  const alerts: AlertRow[] = [
    { element_id: "e", district_id: "d1", month: "2025-01-01", value: 5, n_prior: 12, mean_prior: 1, sd_prior: 1, threshold: 3, status: "normal" },
    { element_id: "e", district_id: "d1", month: "2025-02-01", value: 50, n_prior: 12, mean_prior: 1, sd_prior: 1, threshold: 3, status: "alert" },
    { element_id: "e", district_id: "d2", month: "2025-01-01", value: 5, n_prior: 12, mean_prior: 1, sd_prior: 1, threshold: 9, status: "normal" },
  ];
  const months = ["2025-01-01", "2025-02-01", "2025-03-01"];

  it("returns a null threshold for months without an alert row for that district", () => {
    expect(districtThresholdSeries(alerts, "d1", months)).toEqual([3, 3, null]);
  });

  it("returns a null threshold for a month with 'not enough history', even if one was computed", () => {
    const withUnreliable: AlertRow[] = [
      ...alerts,
      { element_id: "e", district_id: "d3", month: "2025-01-01", value: 5, n_prior: 2, mean_prior: 1, sd_prior: 1, threshold: 3, status: "not enough history" },
    ];
    expect(districtThresholdSeries(withUnreliable, "d3", ["2025-01-01"])).toEqual([null]);
  });

  it("only includes months where that district's status is alert", () => {
    expect(alertMonthsForDistrict(alerts, "d1")).toEqual(new Set(["2025-02-01"]));
    expect(alertMonthsForDistrict(alerts, "d2")).toEqual(new Set());
  });
});

describe("toPublicGeoJson", () => {
  it("strips raw DHIS2 fields and keeps only district_id in properties", () => {
    const geo = {
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          id: "d1",
          geometry: { type: "Polygon" as const, coordinates: [[[0, 0], [0, 1], [1, 1], [0, 0]]] },
          properties: { district_id: "d1", parentGraph: "/a/b", groups: ["g1"] },
        },
      ],
    };

    const cleaned = toPublicGeoJson(geo);
    expect(cleaned.features[0].properties).toEqual({ district_id: "d1" });
    expect(cleaned.features[0].id).toBe("d1");
  });
});
