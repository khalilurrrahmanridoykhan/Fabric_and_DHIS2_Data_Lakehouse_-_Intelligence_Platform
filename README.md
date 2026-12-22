# Sierra Leone malaria dashboard (demo)

A dashboard for the pipeline `DHIS2 API -> Fabric notebooks -> Lakehouse lh_health (bronze -> silver -> gold) -> this dashboard`.
It reads a pre-exported `data/snapshot.json` by default, so it keeps working after the
Fabric trial ends. See `/about` in the running app, or `DASHBOARD_BUILD.md`, for the
data rules and limits.

**This uses DHIS2 public demo data for Sierra Leone. It is not real surveillance data
and must never be used for real decisions.**

## Stack

Next.js (App Router, TypeScript strict), Tailwind CSS, Apache ECharts, MapLibre GL JS,
Zod, Vitest, Playwright.

## Setup

```bash
npm install
```

Place the exported snapshot at `data/snapshot.json` (see "Shape of snapshot.json" in
`DASHBOARD_BUILD.md`). Copy `.env.example` to `.env.local` if you need to override
`DATA_SOURCE` (default `snapshot`; `fabric` is an optional live mode, not yet built).

```bash
cp .env.example .env.local
```

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run test        # vitest run — unit tests for the data/selector layer
npm run build       # next build — production build
npm run e2e         # playwright test — builds, starts the app, and runs the one E2E test
```

Run all of these before committing; `npm run build` also runs its own TypeScript check.

## Project layout

- `data/snapshot.json` — the gold-table export + district GeoJSON (gitignored; see
  `DASHBOARD_BUILD.md` for its shape and where to get it).
- `lib/data/` — `source.ts` (the `DataSource` interface, snapshot vs. fabric mode),
  `snapshot.ts` (reads and validates the snapshot file, server-only), `schema.ts` (Zod
  schemas), `selectors.ts` (all business rules: national totals, month comparisons,
  positivity rate, alerts, reporting history — see its comments for which brief rule
  each function implements).
- `lib/url/overview-params.ts` — validates the Overview page's `?element=&month=&district=`
  query params with safe fallbacks.
- `app/` — `/` Overview, `/districts/[id]` District, `/alerts` Alerts, `/about` How it
  works.
- `components/` — `DistrictMap` (MapLibre choropleth), `TrendChart` (ECharts, multi-series
  with optional dashed threshold line and alert markers), `FilterBar`, `AlertsTable`,
  `AboveExpectedList`, `ReportingHistory`, `StatTile`.
- `e2e/` — the one required Playwright end-to-end test (open the app, choose a district,
  confirm the trend changes from national to that district).

## Deploying (snapshot mode)

This app is read-only and needs no database. To deploy to Vercel in snapshot mode:

1. Push this repository to GitHub (or your git host of choice).
2. Import it in Vercel.
3. `data/snapshot.json` is committed to this repo and is read at request time on
   the server, so no extra upload step is needed. If you ever replace it with a
   fresh export, commit the new file too.
4. Leave `DATA_SOURCE` unset, or set it to `snapshot`, in the Vercel project's
   environment variables. Do not set the Fabric variables unless you are
   intentionally turning on phase 5 (live mode), which is not implemented yet.
5. Deploy. No other configuration is required.
