import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

export type ElementCategory = "Malaria" | "ANC";

export type AlertStatus = "alert" | "normal" | "no report" | "not enough history";

export type DimDistrict = {
  district_id: string;
  district: string;
};

export type DimElement = {
  element_id: string;
  element: string;
  category: ElementCategory;
};

export type FactRow = {
  element_id: string;
  district_id: string;
  month: string;
  value: number | null;
  is_reported: boolean;
};

export type AlertRow = {
  element_id: string;
  district_id: string;
  month: string;
  value: number | null;
  n_prior: number;
  mean_prior: number | null;
  sd_prior: number | null;
  threshold: number | null;
  status: AlertStatus;
};

/**
 * As stored in snapshot.json: properties carry whatever raw DHIS2 fields
 * (parentGraph, groups, ...) came through the export, alongside district_id.
 */
export type DistrictFeatureCollection = FeatureCollection<Polygon | MultiPolygon>;

/** After `toPublicGeoJson` strips everything but district_id, for sending to the browser. */
export type PublicDistrictGeoProperties = {
  district_id: string;
};

export type PublicDistrictFeatureCollection = FeatureCollection<
  Polygon | MultiPolygon,
  PublicDistrictGeoProperties
>;

export type SnapshotMeta = {
  source: string;
  exported_at: string;
};

export type Snapshot = {
  meta: SnapshotMeta;
  fact_monthly: FactRow[];
  dim_district: DimDistrict[];
  dim_element: DimElement[];
  alerts: AlertRow[];
  geo: DistrictFeatureCollection;
};
