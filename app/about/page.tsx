import { getDataSource, getDataSourceMode } from "@/lib/data/source";
import { formatExportedAt } from "@/lib/format";

export const instant = false;

const PIPELINE_STEPS = [
  { title: "DHIS2 API", detail: "Sierra Leone public demo server" },
  { title: "Fabric notebooks", detail: "Extract and transform" },
  { title: "Lakehouse lh_health", detail: "bronze \u2192 silver \u2192 gold" },
  { title: "This dashboard", detail: "Reads the gold-table export" },
];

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
  const { snapshot, fellBackToSnapshot } = await dataSource.getSnapshot();
  const mode = getDataSourceMode();

  const liveFabric = mode === "fabric" && !fellBackToSnapshot;
  const modeLabel = fellBackToSnapshot
    ? "Snapshot file (fallback \u2014 Fabric unavailable)"
    : mode === "fabric"
      ? "Fabric GraphQL (refreshed daily)"
      : "Snapshot file";
  const exportedAtLabel = liveFabric ? "Loaded from Fabric" : fellBackToSnapshot ? "Showing saved data from" : "Last export";

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-text-primary">How it works</h1>
      <p className="mt-1.5 text-sm text-text-secondary">The pipeline behind this dashboard, the rules it follows, and where its limits are.</p>

      <section className="mt-8">
        <h2 className="mb-5 text-xs font-semibold uppercase tracking-wide text-text-secondary">Pipeline</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((step, i) => (
            <li
              key={step.title}
              className="relative rounded-xl border bg-surface p-4 shadow-sm"
              style={{ borderColor: "var(--color-border)" }}
            >
              <span
                className="mb-2 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: "var(--color-accent-solid)" }}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <p className="text-sm font-semibold text-text-primary">{step.title}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{step.detail}</p>
              {i < PIPELINE_STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-8 -right-2.5 hidden text-text-secondary sm:block lg:block"
                  style={{ opacity: 0.4 }}
                >
                  &rarr;
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10">
        <h2 className="mb-5 text-xs font-semibold uppercase tracking-wide text-text-secondary">Data rules</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {DATA_RULES.map((rule, i) => (
            <li
              key={rule}
              className="flex gap-3 rounded-xl border bg-surface p-4 text-sm text-text-secondary shadow-sm"
              style={{ borderColor: "var(--color-border)" }}
            >
              <span
                className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-bold text-text-secondary"
                style={{ backgroundColor: "var(--color-page)" }}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10">
        <h2 className="mb-5 text-xs font-semibold uppercase tracking-wide text-text-secondary">Limits</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {LIMITS.map((limit) => (
            <li
              key={limit}
              className="flex gap-3 rounded-xl border p-4 text-sm text-text-primary shadow-sm"
              style={{ borderColor: "var(--color-alert)", backgroundColor: "var(--color-alert-soft)" }}
            >
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full" style={{ backgroundColor: "var(--color-alert)" }} />
              <span>{limit}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10">
        <h2 className="mb-5 text-xs font-semibold uppercase tracking-wide text-text-secondary">Data source</h2>
        <p className="mb-4 max-w-3xl text-sm text-text-secondary">
          In Fabric mode this dashboard reads from the <code>gql_health</code> GraphQL API, refreshed daily, and
          keeps that result cached for an hour between fetches. If Fabric can&apos;t be reached, the
          dashboard falls back to the saved snapshot file and says so, both here and in a notice on every page
          &mdash; it never shows a broken page, and it never fails silently.
        </p>
        <div className="rounded-xl border bg-surface p-5 shadow-sm" style={{ borderColor: "var(--color-border)" }}>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-4 border-b pb-3 sm:border-b-0 sm:pb-0" style={{ borderColor: "var(--color-border)" }}>
              <dt className="text-text-secondary">Mode</dt>
              <dd className="font-medium text-text-primary">{modeLabel}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b pb-3 sm:border-b-0 sm:pb-0" style={{ borderColor: "var(--color-border)" }}>
              <dt className="text-text-secondary">Source</dt>
              <dd className="font-medium text-text-primary">{snapshot.meta.source}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b pb-3 sm:border-b-0 sm:pb-0" style={{ borderColor: "var(--color-border)" }}>
              <dt className="text-text-secondary">{exportedAtLabel}</dt>
              <dd className="font-medium text-text-primary">{formatExportedAt(snapshot.meta.exported_at)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-secondary">Coverage</dt>
              <dd className="font-medium text-text-primary">{"13 districts, 2024-12 \u2013 2026-11"}</dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}
