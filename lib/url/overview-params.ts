import { z } from "zod";
import { allMonths, findElementByName, latestMonthForElement } from "@/lib/data/selectors";
import type { Snapshot } from "@/lib/data/types";

export const MAIN_MALARIA_ELEMENT_NAME = "Rapid diagnostic test for Malaria positive";

const rawOverviewParamsSchema = z.object({
  element: z.string().min(1).optional(),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}-01$/)
    .optional(),
  district: z.string().min(1).optional(),
});

export type OverviewSelection = {
  elementId: string;
  month: string;
  districtId: string | undefined;
};

/** Next.js App Router's searchParams prop shape. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * Resolves `?element=&month=&district=` into a concrete selection. Invalid
 * or unknown values fall back to defaults (section 7) instead of erroring:
 * a bad link should degrade, never 500.
 */
export function resolveOverviewSelection(snapshot: Snapshot, searchParams: RawSearchParams): OverviewSelection {
  const candidate = {
    element: typeof searchParams.element === "string" ? searchParams.element : undefined,
    month: typeof searchParams.month === "string" ? searchParams.month : undefined,
    district: typeof searchParams.district === "string" ? searchParams.district : undefined,
  };

  const result = rawOverviewParamsSchema.safeParse(candidate);
  const parsed = result.success ? result.data : {};

  const defaultElement = findElementByName(snapshot.dim_element, MAIN_MALARIA_ELEMENT_NAME);
  const elementId = snapshot.dim_element.some((e) => e.element_id === parsed.element)
    ? (parsed.element as string)
    : defaultElement.element_id;

  const districtId = snapshot.dim_district.some((d) => d.district_id === parsed.district) ? parsed.district : undefined;

  const monthsForElement = new Set(
    snapshot.fact_monthly.filter((r) => r.element_id === elementId).map((r) => r.month)
  );
  const fallbackMonth =
    latestMonthForElement(snapshot.fact_monthly, elementId) ?? allMonths(snapshot.fact_monthly).at(-1);
  const month = parsed.month && monthsForElement.has(parsed.month) ? parsed.month : fallbackMonth;

  if (!month) {
    throw new Error("No months found in data/snapshot.json; cannot resolve a default month.");
  }

  return { elementId, month, districtId };
}
