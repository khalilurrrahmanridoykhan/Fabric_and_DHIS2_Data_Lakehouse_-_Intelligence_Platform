import "server-only";
import { snapshotSchema } from "../schema";
import type { AlertRow, DimDistrict, DimElement, DistrictFeatureCollection, FactRow, Snapshot } from "../types";
import type { RawAlertRow, RawDistrict, RawElement, RawFactRow } from "./queries";

/**
 * Fabric returns a full ISO datetime ("2025-09-01T00:00:00Z"); the rest of
 * the app expects a plain "YYYY-MM-DD" (phase 5 section 4). This is a
 * string slice, never a timezone-sensitive `new Date()` parse.
 */
export function toPlainMonth(isoDateTime: string): string {
  return isoDateTime.slice(0, 10);
}

function toFactRow(raw: RawFactRow): FactRow {
  return {
    element_id: raw.element_id,
    district_id: raw.district_id,
    month: toPlainMonth(raw.month),
    value: raw.value,
    is_reported: raw.is_reported,
  };
}

function toAlertRow(raw: RawAlertRow): AlertRow {
  return {
    element_id: raw.element_id,
    district_id: raw.district_id,
    month: toPlainMonth(raw.month),
    value: raw.value,
    n_prior: raw.n_prior,
    mean_prior: raw.mean_prior,
    sd_prior: raw.sd_prior,
    threshold: raw.threshold,
    status: raw.status as AlertRow["status"],
  };
}

function toDimDistrict(raw: RawDistrict): DimDistrict {
  return { district_id: raw.district_id, district: raw.district };
}

function toDimElement(raw: RawElement): DimElement {
  return { element_id: raw.element_id, element: raw.element, category: raw.category as DimElement["category"] };
}

/** Returns the first duplicate element_id+district_id+month key found, or
 * undefined if every row's key is unique. */
function findDuplicateKey(rows: { element_id: string; district_id: string; month: string }[]): string | undefined {
  const seen = new Set<string>();
  for (const row of rows) {
    const key = `${row.element_id}|${row.district_id}|${row.month}`;
    if (seen.has(key)) return key;
    seen.add(key);
  }
  return undefined;
}

export type FabricRawData = {
  facts: RawFactRow[];
  alerts: RawAlertRow[];
  districts: RawDistrict[];
  elements: RawElement[];
};

/**
 * Converts raw Fabric rows into a Snapshot, reusing `geo` from the local
 * snapshot file since district borders aren't in the gold tables (phase 5
 * section 4). Refuses anything clearly incomplete before it reaches a page
 * (section 5): no facts, no districts, or a duplicate
 * element_id+district_id+month key in fact_monthly or alerts. The result is
 * checked against the same Zod schema as data/snapshot.json, so both modes
 * produce the same Snapshot type.
 */
export function buildSnapshotFromFabric(
  raw: FabricRawData,
  geo: DistrictFeatureCollection,
  fetchedAtIso: string
): Snapshot {
  if (raw.facts.length === 0) throw new Error("Fabric returned zero fact rows");
  if (raw.districts.length === 0) throw new Error("Fabric returned zero districts");

  const fact_monthly = raw.facts.map(toFactRow);
  const alerts = raw.alerts.map(toAlertRow);

  const dupFact = findDuplicateKey(fact_monthly);
  if (dupFact) throw new Error(`Fabric fact_monthly has a duplicate element_id+district_id+month key: ${dupFact}`);
  const dupAlert = findDuplicateKey(alerts);
  if (dupAlert) throw new Error(`Fabric alerts has a duplicate element_id+district_id+month key: ${dupAlert}`);

  const candidate: Snapshot = {
    // Not the time the data was last updated - the time this fetch happened
    // (phase 5 section 4). The About page labels it accordingly.
    meta: { source: "Fabric GraphQL (gql_health)", exported_at: fetchedAtIso },
    fact_monthly,
    dim_district: raw.districts.map(toDimDistrict),
    dim_element: raw.elements.map(toDimElement),
    alerts,
    geo,
  };

  const result = snapshotSchema.safeParse(candidate);
  if (!result.success) {
    throw new Error(`Fabric data does not match the Snapshot schema:\n${result.error.message}`);
  }
  return result.data;
}
