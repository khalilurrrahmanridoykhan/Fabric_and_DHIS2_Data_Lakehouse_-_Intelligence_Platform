import { getDataSource } from "@/lib/data/source";
import { sortAlertsNewestFirst } from "@/lib/data/selectors";
import AlertsTable, { type EnrichedAlertRow } from "@/components/AlertsTable";
import StatTile from "@/components/StatTile";

export const instant = false;

export default async function AlertsPage() {
  const dataSource = await getDataSource();
  const { snapshot } = await dataSource.getSnapshot();

  const districtById = new Map(snapshot.dim_district.map((d) => [d.district_id, d.district]));
  const rows: EnrichedAlertRow[] = sortAlertsNewestFirst(snapshot.alerts).map((a) => ({
    districtId: a.district_id,
    district: districtById.get(a.district_id) ?? a.district_id,
    month: a.month,
    value: a.value,
    threshold: a.threshold,
    status: a.status,
  }));

  const districts = snapshot.dim_district
    .map((d) => ({ id: d.district_id, label: d.district }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const aboveExpectedRows = rows.filter((r) => r.status === "alert");
  const districtsAffected = new Set(aboveExpectedRows.map((r) => r.districtId)).size;
  const noReportCount = rows.filter((r) => r.status === "no report").length;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Alerts</h1>
        <p className="mt-2 max-w-3xl text-sm text-text-secondary">
          Every district-month is checked against its own recent history for{" "}
          <span className="text-text-primary">Rapid diagnostic test for Malaria positive</span>. A row is flagged{" "}
          <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "var(--color-alert)" }} />
            Above expected range
          </span>{" "}
          when the reported value exceeds the mean of the prior months plus two standard deviations. This flags an
          unusual rise relative to that district&apos;s own recent pattern &mdash; it does not account for season,
          and it is not a diagnosis of an outbreak. A month can also show{" "}
          <span className="text-text-primary">No report</span> (the district did not report that month) or{" "}
          <span className="text-text-primary">Not enough history</span> (fewer than the minimum prior months needed
          to compute a threshold).
        </p>
      </header>

      <section aria-label="Alert summary" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total rows" value={String(rows.length)} footnote="13 districts × 23 months" />
        <StatTile label="Above expected range" value={String(aboveExpectedRows.length)} tone="alert" footnote="all time" />
        <StatTile label="Districts affected" value={String(districtsAffected)} footnote="by an alert, ever" />
        <StatTile label="No report" value={String(noReportCount)} footnote="district-months missing" />
      </section>

      <AlertsTable rows={rows} districts={districts} />
    </main>
  );
}
