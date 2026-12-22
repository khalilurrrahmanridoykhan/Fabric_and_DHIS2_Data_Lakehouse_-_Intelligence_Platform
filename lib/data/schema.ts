import { z } from "zod";

const monthString = z
  .string()
  .regex(/^\d{4}-\d{2}-01$/, "month must be YYYY-MM-01, the first of the month");

export const dimDistrictSchema = z.object({
  district_id: z.string().min(1),
  district: z.string().min(1),
});

export const elementCategorySchema = z.enum(["Malaria", "ANC"]);

export const dimElementSchema = z.object({
  element_id: z.string().min(1),
  element: z.string().min(1),
  category: elementCategorySchema,
});

export const factRowSchema = z.object({
  element_id: z.string().min(1),
  district_id: z.string().min(1),
  month: monthString,
  value: z.number().nullable(),
  is_reported: z.boolean(),
});

export const alertStatusSchema = z.enum(["alert", "normal", "no report", "not enough history"]);

export const alertRowSchema = z.object({
  element_id: z.string().min(1),
  district_id: z.string().min(1),
  month: monthString,
  value: z.number().nullable(),
  n_prior: z.number().int().min(0).max(12),
  mean_prior: z.number().nullable(),
  sd_prior: z.number().nullable(),
  threshold: z.number().nullable(),
  status: alertStatusSchema,
});

export const snapshotMetaSchema = z.object({
  source: z.string().min(1),
  exported_at: z.iso.datetime({ offset: true }),
});

// GeoJSON geometry, kept narrow to what the DHIS2 export produces: Polygon and
// MultiPolygon only. Coordinates are validated for nesting depth, not value range.
const positionSchema = z.array(z.number()).min(2);
const linearRingSchema = z.array(positionSchema).min(4);
const polygonCoordinatesSchema = z.array(linearRingSchema).min(1);
const multiPolygonCoordinatesSchema = z.array(polygonCoordinatesSchema).min(1);

const districtGeometrySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Polygon"), coordinates: polygonCoordinatesSchema }),
  z.object({ type: z.literal("MultiPolygon"), coordinates: multiPolygonCoordinatesSchema }),
]);

// properties.* carries raw DHIS2 fields (parentGraph, groups, ...) that must be
// stripped before the GeoJSON reaches the browser; passthrough them here and
// let the loader drop everything but district_id.
const districtFeatureSchema = z.object({
  type: z.literal("Feature"),
  id: z.string().min(1),
  geometry: districtGeometrySchema,
  properties: z.record(z.string(), z.unknown()).nullable(),
});

export const districtFeatureCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(districtFeatureSchema),
});

export const snapshotSchema = z.object({
  meta: snapshotMetaSchema,
  fact_monthly: z.array(factRowSchema),
  dim_district: z.array(dimDistrictSchema),
  dim_element: z.array(dimElementSchema),
  alerts: z.array(alertRowSchema),
  geo: districtFeatureCollectionSchema,
});

export type SnapshotSchema = typeof snapshotSchema;
