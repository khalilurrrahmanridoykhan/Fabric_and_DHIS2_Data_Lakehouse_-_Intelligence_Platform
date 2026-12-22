import Link from "next/link";
import { notFound } from "next/navigation";
import { getDataSource } from "@/lib/data/source";
import {
  alertMonthsForDistrict,
  allMonths,
  districtThresholdSeries,
  elementMonths,
  findElementByName,
  monthlySeries,
  reportedMonths,
} from "@/lib/data/selectors";
import TrendChart, { type ChartMarker } from "@/components/TrendChart";
import ReportingHistory from "@/components/ReportingHistory";

export const instant = false;

export default async function DistrictPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dataSource = await getDataSource();
  const { snapshot } = await dataSource.getSnapshot();

  const district = snapshot.dim_district.find((d) => d.district_id === id);
  if (!district) notFound();

  const months = allMonths(snapshot.fact_monthly);
  const rdtPositive = findElementByName(snapshot.dim_element, "Rapid diagnostic test for Malaria positive");
  const rdtNegative = findElementByName(snapshot.dim_element, "Rapid diagnostic test for Malaria negative");
  const ancFirst = findElementByName(snapshot.dim_element, "ANC 1st visit");
  const ancSecond = findElementByName(snapshot.dim_element, "ANC 2nd visit");

  const positiveSeries = monthlySeries(snapshot.fact_monthly, rdtPositive.element_id, months, district.district_id);
  const thresholdSeries = districtThresholdSeries(snapshot.alerts, district.district_id, months);
  const alertMonths = alertMonthsForDistrict(snapshot.alerts, district.district_id);
  const markers: ChartMarker[] = months
    .map((m, index) => (alertMonths.has(m) ? { index, label: "Above expected range" } : null))
    .filter((m): m is ChartMarker => m !== null);

  const negativeSeries = monthlySeries(snapshot.fact_monthly, rdtNegative.element_id, months, district.district_id);
  const anc1Series = monthlySeries(snapshot.fact_monthly, ancFirst.element_id, months, district.district_id);
  const anc2Series = monthlySeries(snapshot.fact_monthly, ancSecond.element_id, months, district.district_id);

  const rdtMonths = elementMonths(snapshot.fact_monthly, rdtPositive.element_id);
  const reportingHistory = reportedMonths(snapshot.fact_monthly, rdtPositive.element_id, district.district_id, rdtMonths);

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-text-secondary hover:text-accent">
            {"\u2190"} Overview
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-text-primary">{district.district}</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        <section className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
          <TrendChart
            months={months}
            title={`${district.district} \u2014 ${rdtPositive.element}`}
            series={[
              { name: rdtPositive.element, values: positiveSeries, unit: "cases", color: "accent", area: true },
              { name: "Threshold", values: thresholdSeries, unit: "cases", color: "secondary", dashed: true },
            ]}
            markers={markers}
            headingLevel={2}
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
            <TrendChart
              months={months}
              title="RDT positive against negative"
              series={[
                { name: "Positive", values: positiveSeries, unit: "cases", color: "accent" },
                { name: "Negative", values: negativeSeries, unit: "cases", color: "series2" },
              ]}
              headingLevel={2}
            />
          </section>

          <section className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
            <TrendChart
              months={months}
              title="ANC 1st against 2nd visit"
              series={[
                { name: "1st visit", values: anc1Series, unit: "visits", color: "accent" },
                { name: "2nd visit", values: anc2Series, unit: "visits", color: "series2" },
              ]}
              headingLevel={2}
            />
          </section>
        </div>

        <section className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
          <ReportingHistory months={rdtMonths} reported={reportingHistory} headingLevel={2} />
        </section>
      </main>
    </div>
  );
}
