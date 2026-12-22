import { formatMonthLabel } from "@/lib/data/selectors";

export default function ReportingHistory({ months, reported }: { months: string[]; reported: boolean[] }) {
  const reportedCount = reported.filter(Boolean).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium text-text-secondary">Reporting history</h3>
        <span className="text-xs text-text-secondary">
          {reportedCount} of {months.length} months reported
        </span>
      </div>

      <div className="flex flex-wrap gap-1" aria-hidden="true">
        {months.map((m, i) => (
          <div
            key={m}
            title={`${formatMonthLabel(m)}: ${reported[i] ? "reported" : "no report"}`}
            className="h-4 w-4 rounded-sm"
            style={{ backgroundColor: reported[i] ? "var(--color-accent)" : "var(--color-no-data)" }}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-text-secondary">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: "var(--color-accent)" }} />
          Reported
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: "var(--color-no-data)" }} />
          No report
        </span>
      </div>

      <table className="sr-only-table">
        <caption className="sr-only-table">Reporting history by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m, i) => (
            <tr key={m}>
              <td>{formatMonthLabel(m)}</td>
              <td>{reported[i] ? "Reported" : "No report"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
