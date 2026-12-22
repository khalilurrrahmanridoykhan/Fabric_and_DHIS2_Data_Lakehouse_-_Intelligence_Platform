import type {
  AlertRow,
  AlertStatus,
  DimDistrict,
  DimElement,
  DistrictFeatureCollection,
  FactRow,
  PublicDistrictFeatureCollection,
  Snapshot,
} from "./types";

// ---------------------------------------------------------------------------
// Months. Always parse "YYYY-MM-DD" by splitting the string (rule 6): using
// `new Date("2025-01-01")` can shift the month depending on the runtime's
// time zone, because that form is parsed as UTC midnight and then rendered
// in local time.
// ---------------------------------------------------------------------------

export type ParsedMonth = { year: number; month: number }; // month: 1-12

export function parseMonth(month: string): ParsedMonth {
  const [year, m] = month.split("-");
  return { year: Number(year), month: Number(m) };
}

export function compareMonths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatMonthLabel(month: string): string {
  const { year, month: m } = parseMonth(month);
  return `${MONTH_NAMES[m - 1]} ${year}`;
}

/**
 * "Latest month" is the latest month with data for the chosen element
 * (rule 7), not today's month. "With data" means reported, so a trailing
 * run of unreported months does not count as the latest month.
 */
export function latestMonthForElement(rows: FactRow[], elementId: string): string | undefined {
  let latest: string | undefined;
  for (const row of rows) {
    if (row.element_id !== elementId || !row.is_reported) continue;
    if (!latest || compareMonths(row.month, latest) > 0) latest = row.month;
  }
  return latest;
}

export function allMonths(rows: FactRow[]): string[] {
  return [...new Set(rows.map((r) => r.month))].sort(compareMonths);
}

/** Months where a fact row exists for this element (any district), sorted.
 * Elements can start later than the snapshot's overall month range (rule 3),
 * so counting "of how many months" against `allMonths` over-counts for an
 * element that wasn't collected yet in the earliest months. */
export function elementMonths(rows: FactRow[], elementId: string): string[] {
  return [...new Set(rows.filter((r) => r.element_id === elementId).map((r) => r.month))].sort(compareMonths);
}

// ---------------------------------------------------------------------------
// Elements and districts. Always look these up by exact name (section 3):
// never hard-code a DHIS2 element id or district id.
// ---------------------------------------------------------------------------

export function findElementByName(elements: DimElement[], name: string): DimElement {
  const found = elements.find((e) => e.element === name);
  if (!found) throw new Error(`Element not found by exact name: "${name}"`);
  return found;
}

export function findDistrictByName(districts: DimDistrict[], name: string): DimDistrict {
  const found = districts.find((d) => d.district === name);
  if (!found) throw new Error(`District not found by exact name: "${name}"`);
  return found;
}

const TREATMENT_PREFIXES = ["Malaria treated at PHU", "Malaria treated in community"];

export function isTreatmentElement(element: DimElement): boolean {
  return TREATMENT_PREFIXES.some((prefix) => element.element.startsWith(prefix));
}

export function treatmentElements(elements: DimElement[]): DimElement[] {
  return elements.filter(isTreatmentElement);
}

// ---------------------------------------------------------------------------
// National totals (rules 1-3). A missing report is not zero, so it is
// excluded from both the sum and the reporting count, not counted as 0.
// ---------------------------------------------------------------------------

export type NationalTotal = {
  total: number;
  reportingDistrictIds: string[];
  reportingCount: number;
  totalDistricts: number;
};

export function nationalTotal(
  rows: FactRow[],
  elementId: string,
  month: string,
  totalDistricts: number
): NationalTotal {
  let total = 0;
  const reportingDistrictIds: string[] = [];
  for (const row of rows) {
    if (row.element_id !== elementId || row.month !== month) continue;
    if (!row.is_reported || row.value === null) continue;
    total += row.value;
    reportingDistrictIds.push(row.district_id);
  }
  return {
    total,
    reportingDistrictIds,
    reportingCount: reportingDistrictIds.length,
    totalDistricts,
  };
}

// ---------------------------------------------------------------------------
// Month-over-month comparison (rule 4): if the two months have a different
// set of reporting districts, compare only the districts common to both.
// ---------------------------------------------------------------------------

export type MonthComparison = {
  comparableDistrictIds: string[];
  currentTotal: number;
  previousTotal: number;
  change: number | null;
  changePct: number | null;
  isPartial: boolean; // true when the reporting sets differ
};

export function compareMonthTotals(
  rows: FactRow[],
  elementId: string,
  currentMonth: string,
  previousMonth: string
): MonthComparison {
  const current = nationalTotal(rows, elementId, currentMonth, 0);
  const previous = nationalTotal(rows, elementId, previousMonth, 0);

  const currentSet = new Set(current.reportingDistrictIds);
  const previousSet = new Set(previous.reportingDistrictIds);
  const comparableDistrictIds = [...currentSet].filter((id) => previousSet.has(id));
  const isPartial = currentSet.size !== previousSet.size || comparableDistrictIds.length !== currentSet.size;

  const sumFor = (rowsOf: FactRow[], month: string) =>
    rowsOf
      .filter(
        (r) =>
          r.element_id === elementId &&
          r.month === month &&
          r.is_reported &&
          r.value !== null &&
          comparableDistrictIds.includes(r.district_id)
      )
      .reduce((acc, r) => acc + (r.value ?? 0), 0);

  if (comparableDistrictIds.length === 0) {
    return {
      comparableDistrictIds,
      currentTotal: 0,
      previousTotal: 0,
      change: null,
      changePct: null,
      isPartial,
    };
  }

  const currentTotal = sumFor(rows, currentMonth);
  const previousTotal = sumFor(rows, previousMonth);
  const change = currentTotal - previousTotal;
  const changePct = previousTotal === 0 ? null : change / previousTotal;

  return { comparableDistrictIds, currentTotal, previousTotal, change, changePct, isPartial };
}

// ---------------------------------------------------------------------------
// RDT positivity rate (rule 5): only where both positive and negative are
// reported for the same district and month.
// ---------------------------------------------------------------------------

export function rdtPositivityRate(
  rows: FactRow[],
  positiveElementId: string,
  negativeElementId: string,
  districtId: string,
  month: string
): number | null {
  const positive = rows.find(
    (r) => r.element_id === positiveElementId && r.district_id === districtId && r.month === month
  );
  const negative = rows.find(
    (r) => r.element_id === negativeElementId && r.district_id === districtId && r.month === month
  );

  if (!positive?.is_reported || !negative?.is_reported) return null;
  if (positive.value === null || negative.value === null) return null;

  const denominator = positive.value + negative.value;
  if (denominator === 0) return null;

  return positive.value / denominator;
}

/**
 * National RDT positivity rate: aggregated over districts that reported
 * both positive and negative for the month (rule 5), not a mean of
 * per-district rates.
 */
export function nationalRdtPositivityRate(
  rows: FactRow[],
  positiveElementId: string,
  negativeElementId: string,
  month: string
): { rate: number | null; districtsUsed: number } {
  const positiveByDistrict = new Map<string, number>();
  const negativeByDistrict = new Map<string, number>();

  for (const row of rows) {
    if (row.month !== month || !row.is_reported || row.value === null) continue;
    if (row.element_id === positiveElementId) positiveByDistrict.set(row.district_id, row.value);
    else if (row.element_id === negativeElementId) negativeByDistrict.set(row.district_id, row.value);
  }

  let positiveSum = 0;
  let negativeSum = 0;
  let districtsUsed = 0;
  for (const [districtId, positive] of positiveByDistrict) {
    const negative = negativeByDistrict.get(districtId);
    if (negative === undefined) continue;
    positiveSum += positive;
    negativeSum += negative;
    districtsUsed += 1;
  }

  const denominator = positiveSum + negativeSum;
  return { rate: denominator === 0 ? null : positiveSum / denominator, districtsUsed };
}

/**
 * One value per month for a line chart: the district's own value when
 * `districtId` is given, otherwise the national total. A month where the
 * scope didn't report comes back `null` so the chart breaks the line
 * instead of drawing a false zero (rule 1).
 */
export function monthlySeries(
  rows: FactRow[],
  elementId: string,
  months: string[],
  districtId?: string
): (number | null)[] {
  return months.map((month) => {
    if (districtId) {
      const row = rows.find((r) => r.element_id === elementId && r.district_id === districtId && r.month === month);
      return row?.is_reported && row.value !== null ? row.value : null;
    }
    const total = nationalTotal(rows, elementId, month, 0);
    return total.reportingCount > 0 ? total.total : null;
  });
}

/** One flag per month: did this district report this element that month? */
export function reportedMonths(rows: FactRow[], elementId: string, districtId: string, months: string[]): boolean[] {
  return months.map((month) => {
    const row = rows.find((r) => r.element_id === elementId && r.district_id === districtId && r.month === month);
    return row?.is_reported ?? false;
  });
}

// ---------------------------------------------------------------------------
// Alerts (rule 8): "Above expected range", never "outbreak" — the rule does
// not account for season.
// ---------------------------------------------------------------------------

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  alert: "Above expected range",
  normal: "Normal",
  "no report": "No report",
  "not enough history": "Not enough history",
};

export function alertsByStatus(alerts: AlertRow[], status: AlertStatus): AlertRow[] {
  return alerts.filter((a) => a.status === status);
}

export function sortAlertsNewestFirst(alerts: AlertRow[]): AlertRow[] {
  return [...alerts].sort((a, b) => compareMonths(b.month, a.month));
}

export function alertsForDistrict(alerts: AlertRow[], districtId: string): AlertRow[] {
  return alerts.filter((a) => a.district_id === districtId);
}

/** One threshold value per month for a district, null where there isn't one
 * (no alert row that month) or where it isn't trustworthy yet ("not enough
 * history" means too few prior months went into computing it). */
export function districtThresholdSeries(alerts: AlertRow[], districtId: string, months: string[]): (number | null)[] {
  const byMonth = new Map(alertsForDistrict(alerts, districtId).map((a) => [a.month, a]));
  return months.map((month) => {
    const row = byMonth.get(month);
    if (!row || row.status === "not enough history") return null;
    return row.threshold;
  });
}

/** Months, among `months`, where this district was flagged "alert" (rule 8). */
export function alertMonthsForDistrict(alerts: AlertRow[], districtId: string): Set<string> {
  return new Set(alertsForDistrict(alerts, districtId).filter((a) => a.status === "alert").map((a) => a.month));
}

// ---------------------------------------------------------------------------
// Geo. Feature ids are strings equal to district_id; properties otherwise
// carry raw DHIS2 fields (parentGraph, groups, ...) that must never reach
// the browser.
// ---------------------------------------------------------------------------

export function toPublicGeoJson(geo: DistrictFeatureCollection): PublicDistrictFeatureCollection {
  return {
    type: "FeatureCollection",
    features: geo.features.map((feature) => ({
      type: "Feature",
      id: feature.id,
      geometry: feature.geometry,
      properties: { district_id: String(feature.id) },
    })),
  };
}

export function geoFeatureIdsMatchDistricts(snapshot: Pick<Snapshot, "geo" | "dim_district">): boolean {
  const districtIds = new Set(snapshot.dim_district.map((d) => d.district_id));
  if (snapshot.geo.features.length !== snapshot.dim_district.length) return false;
  return snapshot.geo.features.every((f) => districtIds.has(String(f.id)));
}
