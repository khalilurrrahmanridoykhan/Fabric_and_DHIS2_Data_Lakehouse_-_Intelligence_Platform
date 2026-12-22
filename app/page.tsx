import Link from "next/link";
import { getDataSource } from "@/lib/data/source";
import { resolveOverviewSelection } from "@/lib/url/overview-params";
import {
  allMonths,
  compareMonthTotals,
  findElementByName,
  monthlySeries,
  nationalRdtPositivityRate,
  nationalTotal,
  sortAlertsNewestFirst,
  toPublicGeoJson,
} from "@/lib/data/selectors";
import { formatNumber, formatPercent } from "@/lib/format";
import FilterBar from "@/components/FilterBar";
import StatTile, { type StatDelta } from "@/components/StatTile";
import TrendChart from "@/components/TrendChart";
import AboveExpectedList from "@/components/AboveExpectedList";
import DistrictMap from "@/components/DistrictMapLoader";

// The whole dashboard is driven by per-request searchParams (element/month/district
// filters); there is nothing here that can be prerendered statically.
export const instant = false;

const RDT_NEGATIVE_NAME = "Rapid diagnostic test for Malaria negative";

export default async function OverviewPage(props: PageProps<"/">) {
  const searchParams = await props.searchParams;
  const dataSource = await getDataSource();
  const { snapshot } = await dataSource.getSnapshot();

  const selection = resolveOverviewSelection(snapshot, searchParams);
  const { elementId, month, districtId } = selection;

  const months = allMonths(snapshot.fact_monthly);
  const monthIndex = months.indexOf(month);
  const previousMonth = monthIndex > 0 ? months[monthIndex - 1] : undefined;
  const totalDistricts = snapshot.dim_district.length;

  const rdtPositive = findElementByName(snapshot.dim_element, "Rapid diagnostic test for Malaria positive");
  const rdtNegative = findElementByName(snapshot.dim_element, RDT_NEGATIVE_NAME);

  // --- Four figures (always for the main RDT measure, national scope) ---

  const positiveNow = nationalTotal(snapshot.fact_monthly, rdtPositive.element_id, month, totalDistricts);
  const positiveComparison = previousMonth
    ? compareMonthTotals(snapshot.fact_monthly, rdtPositive.element_id, month, previousMonth)
    : undefined;
  const positiveDelta: StatDelta | undefined =
    positiveComparison && positiveComparison.change !== null
      ? {
          kind: "number",
          change: positiveComparison.change,
          favorable: "down",
          note: positiveComparison.isPartial ? "comparable districts only" : undefined,
        }
      : undefined;

  const positivityNow = nationalRdtPositivityRate(snapshot.fact_monthly, rdtPositive.element_id, rdtNegative.element_id, month);
  const positivityPrev = previousMonth
    ? nationalRdtPositivityRate(snapshot.fact_monthly, rdtPositive.element_id, rdtNegative.element_id, previousMonth)
    : undefined;
  const positivityDelta: StatDelta | undefined =
    positivityNow.rate !== null && positivityPrev?.rate != null
      ? {
          kind: "percentPoints",
          change: positivityNow.rate - positivityPrev.rate,
          favorable: "down",
          note: positivityNow.districtsUsed !== positivityPrev.districtsUsed ? "comparable districts only" : undefined,
        }
      : undefined;

  const reportingDelta: StatDelta | undefined =
    previousMonth !== undefined
      ? {
          kind: "number",
          change:
            positiveNow.reportingCount -
            nationalTotal(snapshot.fact_monthly, rdtPositive.element_id, previousMonth, totalDistricts).reportingCount,
          favorable: "up",
        }
      : undefined;

  const alertsForMonth = (m: string) => snapshot.alerts.filter((a) => a.month === m && a.status === "alert").length;
  const aboveExpectedNowCount = alertsForMonth(month);
  const aboveExpectedDelta: StatDelta | undefined =
    previousMonth !== undefined
      ? { kind: "number", change: aboveExpectedNowCount - alertsForMonth(previousMonth), favorable: "down" }
      : undefined;

  // --- Map + trend, driven by the chosen element/month/district ---

  const selectedElement = snapshot.dim_element.find((e) => e.element_id === elementId)!;
  const selectedDistrict = districtId ? snapshot.dim_district.find((d) => d.district_id === districtId) : undefined;

  const mapValues = snapshot.dim_district.map((d) => {
    const row = snapshot.fact_monthly.find(
      (r) => r.element_id === elementId && r.district_id === d.district_id && r.month === month
    );
    return { districtId: d.district_id, district: d.district, value: row?.is_reported ? row.value : null };
  });

  const trendSeries = monthlySeries(snapshot.fact_monthly, elementId, months, districtId);
  const trendTitle = selectedDistrict
    ? `${selectedDistrict.district} \u2014 ${selectedElement.element}`
    : `National \u2014 ${selectedElement.element}`;
  // Each national-trend point is a sum across whichever districts reported
  // that month (rule 1), so the tooltip says how many that was. Not shown
  // once a single district is selected, since then the line is just that
  // district's own report, not a sum.
  const trendTooltipNotes = selectedDistrict
    ? undefined
    : months.map((m) => {
        const total = nationalTotal(snapshot.fact_monthly, elementId, m, totalDistricts);
        return total.reportingCount > 0 ? `${total.reportingCount} of ${total.totalDistricts} districts reported` : null;
      });

  // --- Standing panel of every above-expected-range alert, independent of the month filter ---

  const aboveExpectedEntries = sortAlertsNewestFirst(snapshot.alerts.filter((a) => a.status === "alert")).map((a) => ({
    districtId: a.district_id,
    district: snapshot.dim_district.find((d) => d.district_id === a.district_id)?.district ?? a.district_id,
    month: a.month,
    value: a.value as number,
    threshold: a.threshold as number,
  }));

  const elementOptions = snapshot.dim_element.map((e) => ({ id: e.element_id, label: e.element, category: e.category }));
  const districtOptions = snapshot.dim_district
    .map((d) => ({ id: d.district_id, label: d.district }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Overview</h1>
          <p className="mt-1 text-sm text-text-secondary">National and district-level malaria reporting at a glance.</p>
        </div>
      </header>

      <div className="border-b bg-page px-4 py-4 sm:px-6" style={{ borderColor: "var(--color-border)" }}>
        <div className="mx-auto max-w-7xl">
          <FilterBar
            elements={elementOptions}
            months={months}
            districts={districtOptions}
            selection={{ elementId, month, districtId }}
          />
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        <section
          aria-label="Key figures"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          <StatTile
            label="National RDT positive cases"
            value={formatNumber(positiveNow.total)}
            delta={positiveDelta}
            footnote={`${positiveNow.reportingCount} of ${positiveNow.totalDistricts} districts reported`}
          />
          <StatTile
            label="National RDT positivity rate"
            value={positivityNow.rate === null ? "\u2014" : formatPercent(positivityNow.rate)}
            delta={positivityDelta}
            footnote={`${positivityNow.districtsUsed} districts reported both positive and negative`}
          />
          <StatTile
            label="National districts reporting"
            value={`${positiveNow.reportingCount} of ${positiveNow.totalDistricts}`}
            delta={reportingDelta}
          />
          <StatTile
            label="National above expected range"
            value={`${aboveExpectedNowCount} of ${totalDistricts}`}
            delta={aboveExpectedDelta}
            footnote="Rapid diagnostic test for Malaria positive"
            tone="alert"
          />
        </section>

        <section aria-label="District map and selection" className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-text-secondary">{`${selectedElement.element} by district`}</h2>
            {selectedDistrict ? (
              <Link href={`/districts/${selectedDistrict.district_id}`} className="pill-link-accent rounded-full px-3 py-1 text-xs font-medium">
                {`View ${selectedDistrict.district} district page \u2192`}
              </Link>
            ) : null}
          </div>
          <DistrictMap geo={toPublicGeoJson(snapshot.geo)} values={mapValues} selectedDistrictId={districtId} unit="cases" />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
            <TrendChart
              months={months}
              series={[{ name: selectedElement.element, values: trendSeries, unit: "cases", color: "accent", area: true }]}
              title={trendTitle}
              tooltipNotes={trendTooltipNotes}
            />
          </section>

          <section className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
            <AboveExpectedList entries={aboveExpectedEntries} />
          </section>
        </div>
      </main>
    </div>
  );
}
