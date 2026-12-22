import { getDataSource, getDataSourceMode } from "@/lib/data/source";
import { formatExportedAt } from "@/lib/format";

export const instant = false;

const PIPELINE_STEPS = ["DHIS2 API", "Fabric notebooks", "Lakehouse lh_health (bronze \u2192 silver \u2192 gold)", "This dashboard"];

const DATA_RULES = [
  "A missing report is not zero. It shows as \u201cNo report\u201d, breaks the line in charts, and is a neutral grey on the map.",
  "Different elements are never added together \u2014 they measure different things and overlap.",
  "A national value is the sum of the districts that reported, and the page always says how many that was, for example \u201c12 of 13 districts reported\u201d.",
  "When two months are compared and their reporting districts differ, only the districts that reported in both months are compared, and the page says so.",
  "RDT positivity rate is positive \u00f7 (positive + negative), calculated only where both were reported for the same district and month.",
  "Months are plain dates (\u201cYYYY-MM-DD\u201d) parsed by splitting the string, never by time-zone-sensitive date parsing.",
  "\u201cLatest month\u201d means the latest month with data for the chosen element, not today's calendar month.",
  "An alert means the reported value is above the mean of up to 12 earlier months plus two standard deviations. It is called \u201cAbove expected range\u201d, never \u201coutbreak\u201d.",
  "No forecasting is shown. Two years of monthly data are not enough to support one.",
];

const LIMITS = [
  "This is DHIS2 public demo data for Sierra Leone, not real surveillance data \u2014 it must never be used for real decisions.",
  "\u201cAbove expected range\u201d does not account for seasonal malaria patterns, so a seasonal rise can trigger it even when nothing unusual is happening.",
  "Alert thresholds need prior months of reports to compute; districts with too little reporting history show \u201cNot enough history\u201d instead of a status.",
  "The map and charts only ever show what districts reported \u2014 they cannot distinguish \u201cno malaria cases\u201d from \u201cdistrict did not report\u201d.",
];

export default async function AboutPage() {
  const dataSource = await getDataSource();
  const snapshot = await dataSource.getSnapshot();
  const mode = getDataSourceMode();

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold text-text-primary">How it works</h1>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-medium text-text-primary">Pipeline</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {PIPELINE_STEPS.map((step, i) => (
            <span key={step} className="flex items-center gap-2">
              <span className="rounded border bg-surface px-3 py-1.5 text-text-primary" style={{ borderColor: "var(--color-border)" }}>
                {step}
              </span>
              {i < PIPELINE_STEPS.length - 1 ? (
                <span aria-hidden="true" className="text-text-secondary">
                  &rarr;
                </span>
              ) : null}
            </span>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-medium text-text-primary">Data rules</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-text-secondary">
          {DATA_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-medium text-text-primary">Limits</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-text-secondary">
          {LIMITS.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium text-text-primary">Data source</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-text-secondary">Mode</dt>
          <dd className="text-text-primary">{mode === "snapshot" ? "Snapshot file (data/snapshot.json)" : "Live Fabric GraphQL"}</dd>
          <dt className="text-text-secondary">Source</dt>
          <dd className="text-text-primary">{snapshot.meta.source}</dd>
          <dt className="text-text-secondary">Last export</dt>
          <dd className="text-text-primary">{formatExportedAt(snapshot.meta.exported_at)}</dd>
          <dt className="text-text-secondary">Coverage</dt>
          <dd className="text-text-primary">13 districts, 2024-12 through 2026-11</dd>
        </dl>
      </section>
    </main>
  );
}
