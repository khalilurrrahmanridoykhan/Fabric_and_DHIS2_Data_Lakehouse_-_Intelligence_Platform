# Build brief: DHIS2 Malaria Dashboard

You are building a production-quality web dashboard. Read this whole file first, then build it in the phases listed in section 9. After each phase, run the checks for that phase and report the result before moving on.

## 1. What this is

A custom-coded dashboard that replaces Power BI at the end of this pipeline, which already exists and works:

```
DHIS2 API -> Fabric notebooks -> Lakehouse lh_health (bronze -> silver -> gold) -> THIS DASHBOARD
```

- Audience: public health programme staff who need to see where malaria is rising, which districts are not reporting, and what needs follow-up.
- Data: DHIS2 public demo server, Sierra Leone sample data, 13 districts, months from 2024-12 to 2026-11.
- This is demo data. The interface must say so on every page: "DHIS2 public demo data. Not for real decisions."

## 2. Tech stack

- Next.js (current stable, App Router), TypeScript in strict mode
- Tailwind CSS
- Apache ECharts for charts
- MapLibre GL JS for the district map
- Zod for validating data
- Vitest for unit tests, Playwright for one end-to-end test
- Deploy target: Vercel

Do not add a UI kit, a state library or a database unless something here cannot be done without it.

## 3. Data: two modes behind one interface

Environment variable `DATA_SOURCE` picks the mode. Default is `snapshot`.

| Mode | Source | When |
|---|---|---|
| `snapshot` | `data/snapshot.json` in this repo | Development and the public site. Works after the Fabric trial ends. |
| `fabric` | Fabric API for GraphQL, called from the server | Optional live mode, phase 5 only |

Create `lib/data/source.ts` with one interface, implemented by `snapshot.ts` and `fabric.ts`. Pages and components must never know which mode is active.

Read `data/snapshot.json` only on the server. Never import it into a client component. If the file is missing, stop and tell me; do not invent data.

### Shape of snapshot.json (about 1 MB)

```ts
type Snapshot = {
  meta: { source: string; exported_at: string };      // ISO timestamp, UTC
  fact_monthly: {                                      // 5,954 rows
    element_id: string;
    district_id: string;
    month: string;                                     // "2025-01-01", always the first of the month
    value: number | null;                              // null when not reported
    is_reported: boolean;
  }[];
  dim_district: { district_id: string; district: string }[];                  // 13 rows
  dim_element: { element_id: string; element: string; category: "Malaria" | "ANC" }[]; // 22 rows
  alerts: {                                            // 299 rows: 13 districts x 23 months
    element_id: string;
    district_id: string;
    month: string;
    value: number | null;
    n_prior: number;                                   // earlier reports used, 0 to 12
    mean_prior: number | null;
    sd_prior: number | null;
    threshold: number | null;                          // mean_prior + 2 * sd_prior
    status: "alert" | "normal" | "no report" | "not enough history";
  }[];
  geo: GeoJSON.FeatureCollection;                      // 13 district borders, Polygon and MultiPolygon
};
```

- `geo.features[].id` equals `district_id`. All 13 match. Feature ids are strings, so copy the id into `properties.district_id` and use `promoteId: "district_id"` in MapLibre.
- `geo` properties also hold DHIS2 fields such as `parentGraph` and `groups`. Remove them before sending the GeoJSON to the browser.

### Elements

Always find elements by exact name in `dim_element`. Never hard-code ids.

- ANC: `ANC 1st visit`, `ANC 2nd visit`
- Main malaria measure: `Rapid diagnostic test for Malaria positive`
- Also used: `Rapid diagnostic test for Malaria negative`, `IDSR Malaria`, `Inpatient malaria cases`, `Inpatient malaria deaths`, `Malaria (Deaths < 5 yrs)`, `Malaria referrals`
- Treatment: a family of elements starting with `Malaria treated at PHU` or `Malaria treated in community`
- `Malaria Outbreak Threshold` is a threshold, not a count. Leave it out of the element picker.

## 4. Data rules (these matter more than looks)

1. A missing report is not zero. Show it as "No report", break the line in the chart, and use a hatched or neutral grey fill on the map.
2. Never add different elements together. They overlap.
3. A national value is the sum of the districts that reported. Always show how many did, for example "12 of 13 districts reported".
4. If the two months being compared have a different set of reporting districts, compare only districts that reported in both, and say so.
5. RDT positivity rate = positive / (positive + negative), only where both are reported for the same district and month.
6. Months are plain dates. Parse `YYYY-MM-DD` by splitting the string. Do not use `new Date("2025-01-01")`, which can shift the month in some time zones.
7. "Latest month" is the latest month with data for the chosen element, not today's month.
8. An alert means "above the average of up to 12 earlier months plus 2 standard deviations". It does not account for season. Call it "Above expected range", never "outbreak".
9. Do not add a forecast. Two years of data are not enough to support one.

## 5. Pages

### `/` Overview
- Header: title, demo-data notice, last export time from `meta.exported_at`
- Filter bar: element, month, district. Filters live in the URL query string so a view can be shared.
- Four figures for the chosen month: RDT positive cases, RDT positivity rate, districts reporting, districts above expected range. Each shows the change from the previous month where rule 4 allows it.
- District map coloured by the chosen element, with legend, hover tooltip and click to select a district
- Monthly trend for the chosen element, national or for the selected district
- List of districts above expected range, newest first, with value, threshold and difference

### `/districts/[id]` District
- Trend of RDT positive cases with the threshold line and marked alert months
- RDT positive against negative by month
- ANC 1st against 2nd visit by month
- Reporting history: one cell per month, reported or not

### `/alerts` Alerts
- All 299 rows, filterable by status and district, sortable, with CSV download of the filtered rows
- A short plain explanation of the rule and its limits

### `/about` How it works
- The pipeline as a simple diagram, the data rules, the limits, and the data source

## 6. Design

- Calm, dense and readable, like a tool someone uses every day. No gradients, no glass effects, no decorative icons, no marketing hero.
- One accent colour. A sequential scale for the map. Reserve one warm colour for "above expected range" and use it for nothing else.
- Do not rely on colour alone: alerts also get a label or marker.
- Numbers use thousands separators and tabular figures. Charts show units and real axis labels.
- Works from 360 px to wide desktop. On a phone the map comes after the figures.
- Light and dark theme, following the system setting.
- Every chart has loading, empty and error states, and a text or table alternative.
- Map: no external basemap. Draw the district borders on a plain background and fit to their bounds.

## 7. Security

- No secret may reach the browser. Never prefix a secret with `NEXT_PUBLIC_`.
- `.env.local` stays out of git. Commit an `.env.example` with empty values.
- Fabric is called only from server code marked with `import "server-only"`.
- The app is read-only. No writes, no mutations.
- Validate all query parameters with Zod and fall back to defaults when they are invalid.

## 8. Fabric mode (phase 5, optional)

Only start this when I say the GraphQL API `gql_health` exists and I have filled in `.env.local` myself. Never ask me to paste a secret into chat.

```
DATA_SOURCE=fabric
FABRIC_TENANT_ID=
FABRIC_CLIENT_ID=
FABRIC_CLIENT_SECRET=
FABRIC_GRAPHQL_ENDPOINT=
```

- Get a token with the OAuth2 client credentials flow from Microsoft Entra, scope `https://api.fabric.microsoft.com/.default`. Cache it until shortly before it expires.
- Query names and field names come from the generated schema. Ask me to copy a working query from the Fabric GraphQL editor. Do not guess them.
- Lists return `items`, `hasNextPage` and `endCursor`. The default page is 100 rows, so always page with `first` and `after` until `hasNextPage` is false. Loading only the first 100 rows of `fact_monthly` would silently give wrong totals.
- District borders are not in the gold tables. Keep reading `geo` from the snapshot.
- Cache results on the server for one hour. The source data changes at most daily.
- If Fabric fails, fall back to the snapshot and show "Showing saved data from <date>". Never fall back silently.

## 9. Phases and checks

**Phase 1: Data layer.** Types, Zod schema, snapshot loader, selectors, unit tests.
Check that the tests confirm:
- 5,954 fact rows, 13 districts, 22 elements, 299 alert rows
- 5,084 reported and 870 not reported
- Alert statuses: 3 `alert`, 14 `no report`, 204 `normal`, 78 `not enough history`
- The three alerts are Kambia 2025-09 (4,761), Bombali 2026-05 (8,941) and Western Area 2026-05 (9,317)
- Bo, 2025-01, RDT positive = 11,111
- All 13 GeoJSON features match a district

These numbers belong to the export of 22 December 2026. If I export again they may change; tell me instead of editing the tests to pass.

**Phase 2: Overview page.** Check filters, URL state, map click, missing data and phone width.

**Phase 3: District, Alerts and About pages.** Check CSV output against the table.

**Phase 4: Finish.** Accessibility pass, Lighthouse, one Playwright test (open, choose a district, see the trend change), README with setup steps, deploy to Vercel in snapshot mode.

**Phase 5: Fabric mode.** Optional, see section 8.

## 10. How to work

- Ask before adding a dependency that is not listed.
- Do not invent numbers, placeholder charts or sample rows.
- Run type check, lint, tests and a production build at the end of every phase, and show me the output.
- Commit after each phase with a clear message.
- If something in this file conflicts with the actual data, stop and tell me.
