# ColdStart

*Your first look at what needs attention.*

An operations lead needs to know which services have changed and where to investigate first. ColdStart puts recent reliability signals, their baseline, and the underlying service metrics on one screen for a short morning review. It runs locally on historical daily usage data.

## Quick start

Use **Node.js 22.x, version 22.12.0 or newer within that major release**, and npm. The verified setup used Node 22.12.0 and npm 11.11.0. Check `node --version` and `npm --version` in the same terminal before installing. The repository enforces the Node range during installation.

```sh
npm ci
npm run dev
```

`npm ci` installs the locked dependencies. After that one-time setup, `npm run dev` starts both the frontend at `http://localhost:5173` and the Express API at `http://localhost:3001`. Vite proxies the frontend's relative `/api` requests to Express. These are the default local ports.

The setup script runs before development, production startup, and tests. It reuses a verified `data/service-usage.json`, or downloads it from the configured assignment source when absent. It checks the SHA-256 of the original bytes and verifies that the file contains a JSON array before saving a download.

If the download fails, the command prints the source URL, target path, and expected hash. Obtain the original file supplied with the assignment, save it as `data/service-usage.json` without edits, and rerun the command. If the existing file has a different hash, move it aside before placing the original copy. Setup exits without overwriting it. To check data setup on its own, run `npm run setup:data`.

## Production mode

```sh
npm run build
npm start
```

Express serves the built frontend and API together at `http://localhost:3001` by default. Set the `PORT` environment variable before `npm start` to use a different port.

## What the dashboard shows

- **Needs attention, error rate, and failed requests.** Compare the reporting period with the previous period and see the observation coverage.
- **Service filter and Reset.** Narrow the KPIs, chart and table together. Use **Inspect service** in the attention panel to open the flagged service in the same view.
- **Historical error-rate chart and service table.** The chart shades the reporting period and shows earlier context. The table lists reliability, requests, cost and service status, with flagged services first.
- **Deterioration evidence and data quality.** The panel shows the signals and comparison windows behind a flag. Counts distinguish available history, insufficient observations, and flags hidden by the filter. The responsive interface includes loading, retry and empty states.

## Architecture

```text
Verified JSON file → Express loads and normalizes once
                   → Metrics and attention rules in memory
                   → Dashboard API → React dashboard

Development   React in Vite → /api proxy → Express
Production    Express serves the built frontend and API together
```

The frontend uses React, TypeScript, Vite, Tailwind CSS, Recharts and Lucide icons. The TypeScript Express server owns aggregation, and both sides use shared API types. Vitest covers data handling, metrics, detection and formatting. In-memory storage keeps this small, read-only local assignment simple. There are no user accounts or writes that require authentication or a database.

```text
scripts/setup-data.mjs   Download, verify and reuse the dataset
server/                  Normalization, metrics, attention rules and API
shared/types.ts          API contracts
src/                     Dashboard, filters and chart
tests/                   Synthetic and historical-data checks
```

## Data quality

- Malformed rows, invalid dates and invalid request or error counts are quarantined. Exact duplicates are removed.
- Service names are trimmed and lowercased. For conflicting records that map to the same service and date, the server keeps a unique row already using the canonical name and quarantines the rest. If no unique canonical row exists, it quarantines the conflict. Similar measurements can suggest a different service identity. They do not establish it, so ambiguous records are excluded instead of reassigned.
- Records are sorted by date and service. Missing observations stay missing and appear as gaps in the chart. Null latency and negative or otherwise invalid cost remain unavailable without discarding valid request and error counts. A zero would represent a measurement and could distort the results.
- The API reports raw and accepted counts, duplicates, quarantines, unavailable values and missing observations. The dashboard shows a summary. The original file stays ignored by Git.

## Metrics

- **Error rate** is total errors divided by total requests. The change is reported in percentage points. Zero total requests produces an unavailable rate.
- **Failed requests** is the sum of errors. Its comparison is a relative percentage change when the baseline is nonzero.
- **Typical daily p95** is the median of the available daily p95 values for a service. Calculating an aggregate period p95 would require request-level measurements or mergeable distributions.
- **Coverage** compares observed service-days with the number expected across the selected services and calendar dates. The chart can show extra days for context. Only dates in the reporting period contribute to its KPI and table values.

## Deterioration rules

Attention compares two fixed seven-day windows. The recent window ends on `endDate`, and the baseline is the preceding seven days. Changing the reporting start date leaves these windows unchanged.

- **Errors:** recent error rate is at least **1.5×** baseline and rises by at least **0.25 percentage points**. Both windows need five observed days and positive total requests.
- **Latency:** recent median daily p95 is at least **1.5×** baseline and rises by at least **50 ms**. Both windows need five valid daily p95 measurements.
- A zero baseline uses the absolute threshold alone. A service is **Attention** if either evaluable signal flags, **Stable** if both are evaluable and neither flags, and **Insufficient** when neither flags and at least one signal cannot be evaluated. Dates outside dataset coverage are insufficient.
- Estimated excess failures subtract the failures expected at the baseline rate from the observed recent failures. The estimate is unavailable if the error comparison cannot be made. Flags are ranked by excess failures, then p95 ratio, then service name. Missing estimates or ratios sort last at their respective ranking step.

These deterministic rules identify changes that merit investigation. They do not determine causes or establish service health.

## API

- **`GET /api/health`** returns startup health and the number of accepted records.
- **`GET /api/dashboard`** returns period comparisons, service metrics, chart points, attention and data quality. Omit `service` to include all services, or send the exact service name from `meta.services`. Dates use `YYYY-MM-DD` and are inclusive UTC calendar days. With no dates, the reporting period is the latest seven days ending on the last dataset date. The comparison is the same length immediately before it when enough history exists.

```sh
curl http://localhost:3001/api/health
curl http://localhost:3001/api/dashboard
curl "http://localhost:3001/api/dashboard?startDate=2026-01-01&endDate=2026-01-07"
```

A date range can span at most **366 inclusive days**. Malformed, empty or repeated values return `400 INVALID_PARAMETER`. Unrecognized services return `400 UNKNOWN_SERVICE`, and reversed or oversized ranges return `400 INVALID_RANGE`. A valid selection outside available observations returns `200` with empty or unavailable measurements. Unknown API paths return `404 NOT_FOUND`. Unexpected server errors return `500 INTERNAL`.

## Testing and verification

```sh
npm test
npm run typecheck
npm run build
```

The suite has **39 tests across four files**, covering hand-calculated synthetic cases, historical-data expectations and formatting regressions. Phase 5 also checked all eight service filters, chart behaviour, responsive layouts, keyboard focus and recovery from an API restart in Chrome. Development and production HTTP smoke checks passed. The full and runtime-only npm audits reported zero findings after the targeted Vitest update.

## Coding agent workflow

Claude helped plan the project, profile the data and review the technical approach. ChatGPT reviewed the specification and proposed corrections. The developer directed the work, made decisions and approved each phase. Codex independently verified the data, implemented the app, wrote and ran tests, and performed browser QA and defect fixes.

The team kept the ambiguous record quarantined because its inferred identity was uncertain. During QA, the team also kept the existing bundle layout after finding that the default view needs both the chart and React DOM. Moving that code into another eagerly loaded file would leave the initial JavaScript cost in place.

## Trade-offs and next improvement

ColdStart uses historical observations and fixed heuristics. Missing and ambiguous rows constrain what it can compare, and steady poor performance can fall below the change thresholds. Date range controls and table search are outside the current interface. The production build emits a Vite chunk-size warning because the default view loads the chart with the rest of the dashboard.

With more time, add an operator-controlled reporting date range while keeping the selected-period metrics and fixed attention windows visibly separate. That would help an operator move the comparison end date back through the history to investigate when a change began.
