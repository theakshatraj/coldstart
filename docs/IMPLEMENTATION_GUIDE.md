# ColdStart: Implementation Guide

*Your first look at what needs attention.*

Status: Phases 0–5 are complete and owner-approved. Phase 6 prepared the reviewer documentation and verified the clean source copy. A1–A5 are confirmed. A6 remains pending and gates publication and deployment. See README.md for current behaviour and docs/DECISIONS.md for the executed checks. This guide preserves the historical plan and dataset evidence for local review.

## 1. Executive summary

One page, one API, one JSON file. It shows which service needs attention, how bad it is, and what changed against the previous 7 days.

In the data, `search` is that service. Comparing 24–30 Oct 2026 with 17–23 Oct:

| search | Previous 7 days | Latest 7 days |
|---|---|---|
| Error rate | 0.84% | 2.70% (+1.85 points, 3.2×) |
| Typical daily p95 (median) | 264 ms | 1,102 ms |
| Failed requests | 13,495 | 42,156 |

`search` accounts for 67% of all failed requests in the latest 7 days. The data does not say why.

## 2. Assignment interpretation

| Type | Items |
|---|---|
| Required | Small API and page; 2–3 decision numbers; service filter; one-command run; public repo; no secrets or employer code; built with Codex |
| Optional (brief) | Date range, search, automatic callout, data handling test |
| Evaluated | Runs, understandable, verified, has a test or two, process is clear, can say what would change |
| Our recommendations | Everything else here, including thresholds, stack and layout |

The brief says about 60 minutes. Prefer less.

## 3. Product objectives

1. Current state: two core KPIs (error rate, failed requests); services needing attention joins in Phase 4.
2. What first: ranked attention list (Phase 4); before that, the table sorted by error rate.
3. Worse than before: 7-day versus previous 7-day comparison.
4. How significant: before, after, change, and excess failed requests.
5. Inspect one service in place: service filter; "View" button from Phase 4.

Observed changes are signals to investigate, never diagnoses.

## 4. Dataset investigation and confirmed findings

Source: the attached `service-usage.json` (31,344 bytes, SHA-256 `b819e48538d09905f4a7a8b7c9cafab2da390ae0dc642480c698ec87220412c3`).

### Structure

- Top level: a JSON array of **241** flat objects, 7 keys each, all keys present in every row.
- Dates: **2026-10-01 to 2026-10-30**, 30 consecutive days, daily granularity. Time zone is not stated.
- 8 services: `auth-api`, `ledger`, `media-resize`, `notifications`, `payments-api`, `reports`, `search`, `web-gateway`. A ninth spelling, `Payments-API`, appears once.
- 4 regions. Each service has exactly one, so region is a label, not a second dimension.
- Rows per raw name: `payments-api` 31, `web-gateway` 29, `Payments-API` 1, the other six 30 each.
- Rows per date: 8 on every date except 12 Oct (9).
- Expected coverage 8 × 30 = 240. After cleaning: 239.
- Present: requests, errors, p95 latency, cost. **Not present:** uptime, resource usage, SLOs, deployments, error types.

### Field profile

| Field | Observed type | Meaning (inferred from name) | Issues found | Handling |
|---|---|---|---|---|
| `date` | string `YYYY-MM-DD` | Observation day | All valid; one row out of date order | Validate; sort |
| `service` | string | Service identifier | One differently cased value | See report |
| `region` | string | Deployment region | None | Display only |
| `requests` | integer, 6,626–677,548 | Requests that day | None | Sum |
| `errors` | integer, 52–9,911 | Failed requests that day | None; never exceeds `requests` | Sum |
| `p95_ms` | integer 41–1,389, or null | 95th percentile latency | 2 nulls | Keep null |
| `cost_usd` | number, −130.28–165.87 | Daily cost in USD | 1 negative | Set to null (A2, confirmed) |

No numeric strings, zeros, non-integer counts or invalid dates were found.

### Data quality report

Line numbers refer to the original file.

| Issue | Affected | Example | Handling | Reason and tradeoff |
|---|---|---|---|---|
| Exact duplicate | 1 extra row | `payments-api`, 12 Oct, lines 91–92 | Keep one | Identical in all fields. If it were two real batches we would undercount, which is unlikely |
| Conflicting, probably mislabelled row (A1, confirmed) | 1 | `Payments-API`, 19 Oct, line 153 | Exclude and disclose | See below. Tradeoff: that day's 588,035 requests and 737 errors are left out |
| Missing service/date | 1 | `web-gateway`, 19 Oct | Leave as a gap | No fabricated record. Window totals have one day fewer |
| Negative cost (A2, confirmed) | 1 | `search`, 9 Oct, −130.28 | Cost = null; keep other fields | Looks like a sign error (130.28 is about $476 per million requests; the other `search` days are $475–525), but that is unconfirmed. Cost totals omit it |
| Null latency | 2 | `media-resize` 5 Oct; `auth-api` 15 Oct | Keep null; skip in latency only | Zero would mean instant responses |
| Row out of order | 1 | 25 Oct `ledger` among 26 Oct rows (line 205) | Sort | No information lost |

**The `Payments-API` row is the important one.** Lowercasing it creates a second, different `payments-api` record for 19 Oct (that day already has one).

| Measure | Stray row | `payments-api` range | `web-gateway` range |
|---|---|---|---|
| Requests | 588,035 | 49,101–98,614 | 335,464–677,548 |
| Error rate | 0.125% | 0.289–0.513% | 0.073–0.128% |
| p95 ms | 46 | 162–204 | 41–52 |
| Cost per million requests | $250 | $932–1,021 | $230–253 |

It matches `web-gateway`, which is missing exactly that day. This is strong inference, not proof. Merging it into `payments-api` would move that service's 17–23 Oct error rate from 0.42% to 0.27% and make the latest week look like a 50% deterioration that did not happen.

### Confirmed findings versus possible risks

Confirmed: the six issues above, and the `search` change. Possible, not observed: time zone boundaries; `errors` possibly counting only some failure types; `cost_usd` possibly including credits (which would make the negative value legitimate).

Not treated as errors: the large `search` values late in the month (sustained across errors and latency); `reports` p95 near 1,000 ms (steady all month); weekend request volume (`search` averages about 40% lower at weekends).

The original file is stored unchanged. All cleaning happens in memory and is reported by the API, summarised in one line on the dashboard and explained in the README.

## 5. Scope and prioritization

| Order | Items |
|---|---|
| Core (P0) | Dataset setup; load and clean; API; two KPIs (error rate, failed requests); service filter and Reset; service table; one chart with context; loading, error and empty states; one-line data quality note; one command; basic data tests; README |
| First stretch (P1) | Automatic deterioration detection: rule, tests, attention KPI, attention panel, Status column (Phase 4) |
| Optional extras (P2) | Only after core, insight, testing and documentation are complete: date inputs, table search, expandable data notes, chart metric toggle, API tests, visual and responsive refinements |
| Outside the budget | Live deployment |

Basic accessibility (labels, focus, text alongside status colour) is part of the core. The API supports date parameters from Phase 2 even if date inputs are never built.

**Cut order when short of time:** optional extras first, then Phase 4. Never cut the core, its tests, honest documentation or repository publication (subject to A6).

## 6. Technology stack and rationale

| Choice | Why | Simpler alternative considered |
|---|---|---|
| React, Vite, TypeScript | Familiar, fast setup | Static HTML and plain JS: fewer parts, but weaker for your stated stack |
| Tailwind | No hand-built CSS system | Plain CSS is also fine |
| Recharts | One line chart without drawing it by hand | Hand SVG costs more time |
| Express | Readable routing | `node:http` saves one dependency, costs clarity |
| In-memory | 239 records | A database adds setup and no value |
| Vitest; Supertest | Same toolchain; Supertest only for API tests | |
| `tsx` | Runs server TypeScript without a second build | Compiling with `tsc` adds config |
| `concurrently` | Cross-platform two-process `dev` | |
| Lucide React | Snowflake and status icons only | Inline SVG; drop it if it causes friction |

One root `package.json`, no workspaces. Use Node 22 LTS (22.12+ or a newer compatible 22.x patch); check dependency engine requirements, pin compatible versions via the lockfile.

## 7. System architecture

```
data/service-usage.json
        │ read once at startup
        ▼
 normalize.ts ──► clean records + quality report
        │
        ▼
 metrics.ts / insights.ts   (pure functions)
        │
        ▼
 Express: GET /api/health, GET /api/dashboard
        │ JSON, same origin
        ▼
 React page: filters → KPIs → attention → chart → table → data notes
```

**Processing flow:** setup script verifies the file → parse → validate shape → drop exact duplicates → resolve identity `(date, normalized service)` → null invalid values → sort → freeze in memory.

**Communication:** filter change → `fetch('/api/dashboard?…')` → abort the previous request → render. The server does all calculation. The browser only formats, sorts and searches.

**Development:** `npm run dev` first runs the dataset setup (`predev`; `start` and `test` do the same), then starts the API on 3001 and Vite on 5173; Vite proxies `/api`.
**Production:** `npm run build` writes `dist/`; `npm start` runs Express, which serves `dist/` and `/api` on `PORT` (default 3001).

Loading once is fast and simple. The tradeoff is that a data change needs a restart. A file that is not a JSON array fails startup loudly.

## 8. Folder structure

```
coldstart/
  data/service-usage.json     original, never edited, ignored by Git
  scripts/setup-data.mjs      obtain and verify the dataset
  server/
    index.ts                  load data, listen
    app.ts                    Express app, routes, query validation
    normalize.ts              cleaning and quality report
    metrics.ts                filtering and aggregation
    insights.ts               attention rule (Phase 4)
  shared/types.ts             API contract used by both sides
  src/
    main.tsx  App.tsx  api.ts  format.ts  index.css
    components/  Filters KpiCards TrendChart ServiceTable DataNotes Attention(Phase 4)
  tests/  normalize.test.ts  metrics.test.ts  insights.test.ts(Phase 4)  api.test.ts(optional)
  docs/
  index.html  package.json  tsconfig.json  vite.config.ts  .gitignore  README.md
```

## 9. Data processing strategy

Rules, in order. They must be general, not hard-coded to the known rows.

1. A row needs a real calendar date, a non-empty service, safe integer `requests >= 0` and safe integer `errors` from 0 to `requests`. Otherwise quarantine it with a reason.
2. Normalize the service name: trim and lowercase.
3. Drop rows identical in every raw field; count them.
4. Logical identity is `(date, normalized service)`. If rows with one identity differ, keep the single row whose raw name was already normalized and quarantine the rest. If there is no single such row, quarantine all of them.
5. A differently cased row with no conflict is accepted under the normalized name and reported.
6. `p95_ms` and `cost_usd`: negative, non-finite, non-numeric or missing becomes null, and is reported.
7. Sort by date, then service.

Reject non-object rows safely; record nullable date/service identifiers for malformed rows. Validate region as a non-empty string or use an explicit unknown label. Never fill missing values with zero. Never remove a value only for being large.

Expected result: 241 raw, 239 accepted, 1 duplicate dropped, 1 quarantined, 2 null latencies, 1 invalid cost, 1 missing service/date.

## 10. Metric definitions

**Periods.** The selected range is inclusive at both ends. Default: the last 7 days of data (24–30 Oct), anchored to the data, not today's date (A5, confirmed). The comparison period is the same number of days immediately before. If it would start before the first data date, show "No earlier period to compare".

The core ships two KPIs: error rate and failed requests. Services needing attention is added in Phase 4 (A3, confirmed). KPIs and table follow the service filter and selected range. The chart's extra context days never enter KPI or table values. Table search, if built, never changes KPIs.

| | Services needing attention (Phase 4) | Error rate | Failed requests |
|---|---|---|---|
| Purpose | Where to look | How unreliable | How much impact |
| Fields | date, service, errors, requests, p95 | errors, requests | errors |
| Formula | Count of services flagged by section 11 | `sum(errors) / sum(requests) × 100` | `sum(errors)` |
| Aggregation | Per service, then count | Ratio of sums | Sum |
| Display | `1 of 8` | `0.60%`, change in points | `62,655`, change in % |
| Filtering | Anchored to the range end date; service filter narrows it; start date does not affect it | Service and range | Service and range |
| Missing data | Insufficient services listed separately, never counted healthy | Uses present rows; show coverage | Same |
| Zero denominator | Section 11 | Null, shown "—" | Zero baseline: no % change |
| Limitation | Heuristic, not an SLO | High-volume services dominate | Rises with traffic as well as failure |

**Default view expected values:** error rate 0.599% against 0.348% (+0.25 points); failed requests 62,655 against 34,393 (+82.2%). Excluding `search`, error rate is 0.23% against 0.25%. From Phase 4: 1 of 8 flagged.

The comparison period has 55 of 56 service-days because of the quarantined row. This inflates the failed-request change somewhat (with that row counted it would be about +78%). Show "55 of 56 service-days" next to the comparison.

**Percentage versus points:** from 0.35% to 0.60% is +0.25 percentage points, but about +72% relative change. Rates use points; counts use percentage change. Calculate unrounded; round only for display.

**Table columns** (supporting detail, not KPIs): requests; failed; error rate and change; typical p95 (median of the daily p95 values, never called a period p95); cost (sum of valid values, with "n of m days" when incomplete). Status is added in Phase 4.

No cross-service p95 is calculated.

## 11. Insight detection logic

Implemented in Phase 4. Until then the interface and API contain no attention fields, so an unbuilt feature never appears as missing data.

**Windows:** recent = 7 days ending on the range end date; baseline = the 7 days before. Equal weekdays in both reduces weekend effects.

**A service is flagged if either holds:**

| Signal | Rule (heuristic; A4, confirmed) |
|---|---|
| Errors | recent rate ≥ 1.5 × baseline **and** rise ≥ 0.25 points |
| Latency | recent median daily p95 ≥ 1.5 × baseline **and** rise ≥ 50 ms |

- Both ratio and absolute floor, so tiny rates and fast services do not trigger on noise.
- Minimum data: 5 of 7 days in each window; for latency, 5 non-null values each. Otherwise "insufficient data" for that signal. Error comparison additionally requires positive total requests in both windows. A service is attention if either evaluable signal flags, stable (meaning no threshold crossed, not healthy) only if both signals are evaluable and neither flags, otherwise insufficient. Count evaluated services as attention plus stable; expose insufficient separately. If none are evaluated, attentionCount is null.
- Zero baseline: apply only the absolute floor and omit the multiple.
- Ranking: excess failed requests = `recentErrors − (baselineRatePct / 100) × recentRequests`, descending; ties by p95 ratio, then name. Missing excess or ratio sorts last; zero baseline ratio is null. A latency-only flag can have negative or unavailable excess; do not describe it as additional failures.
- None flagged: "No service crossed the attention thresholds." Add that this does not prove health.
- Insufficient: "Not enough history before this date to compare" (any end date before 12 Oct, when the baseline first has 5 days). The KPI comparison is separate: it needs a full preceding period, so for a 7-day range it first appears for end date 14 Oct.
- With a service filter: show only that service, plus "N other flagged services hidden by the filter".

**Message:** "search: error rate rose from 0.84% to 2.70% and typical daily p95 from 264 ms to 1,102 ms, 24–30 Oct versus 17–23 Oct. About 29,000 more failed requests than at the earlier rate. Inspect recent search errors and slow requests."

**Backtest:** end dates 12–30 Oct were evaluated. Nothing is flagged through 24 Oct; only `search` is flagged from 25 to 30 Oct. The maximum non-search error ratio was approximately 1.19× (1.191567× before rounding), for `web-gateway` on 24 Oct. The maximum non-search p95 ratio was approximately 1.17×. On 12 Oct, `media-resize` had five baseline records and four non-null p95 measurements. Its error signal was evaluable and stayed below threshold. Its overall status was insufficient, with seven other services stable.

**Limits:** thresholds were chosen after seeing this data, so the backtest is not independent validation. Detection lags: daily p95 and errors were already climbing around 21 Oct, partly inside the baseline. A one-day spike can be diluted. Slow drift can stay below 1.5×. Absolute bad-but-steady performance is not flagged.

## 12. API contracts

Two endpoints. A separate `/api/services` is unnecessary because the dashboard response includes the list.

### GET /api/health

No parameters. `200 {"status":"ok","records":239}`. Startup fails if data cannot load, so there is no degraded state.

### GET /api/dashboard

Purpose: everything the page needs. Example: `/api/dashboard?service=search&startDate=2026-10-24&endDate=2026-10-30`

| Parameter | Rule |
|---|---|
| `service` | Optional; exact canonical name; absent means all |
| `startDate`, `endDate` | Optional, `YYYY-MM-DD`, real dates, inclusive. `endDate` defaults to the latest data date, `startDate` to `endDate − 6` |
| All | Repeated, non-string or empty values are rejected; `startDate <= endDate`. Ranges longer than 366 days return `INVALID_RANGE`. Dates outside coverage are allowed; use UTC calendar arithmetic. |

Core contract (Phases 2–3):

```ts
interface Totals {
  requests: number; errors: number; errorRatePct: number | null;
  observedDays: number; expectedDays: number;   // service-days
}
interface Period { startDate: string; endDate: string }
interface ServiceRow {
  service: string; region: string; current: Totals; errorRateChangePts: number | null;
  typicalP95Ms: number | null; costUsd: number | null; costDays: number;
}
interface DashboardResponse {
  meta: { services: string[]; dataStart: string; dataEnd: string };
  filters: { service: string | null } & Period;
  period: Period; previousPeriod: Period | null;
  kpis: {
    current: Totals; previous: Totals | null;
    errorRateChangePts: number | null; failedRequestsChangePct: number | null;
  };
  services: ServiceRow[];
  seriesPeriod: Period | null;   // chart extent, including context
  series: { date: string; service: string; errorRatePct: number | null; p95Ms: number | null }[];
  quality: { rawRows: number; acceptedRows: number; duplicatesDropped: number;
             quarantined: { date: string | null; service: string | null; reason: string }[];
             nulledValues: { date: string; service: string; field: string; reason: string }[];
             missing: { date: string; service: string }[] };
}
interface ApiError { error: { code: string; message: string } }
```

Added in Phase 4 (required from then on):

```ts
interface Window { errorRatePct: number | null; p95Ms: number | null; days: number; p95Days: number }
interface Attention {
  service: string; reasons: ('errors' | 'latency')[];
  recent: Window; baseline: Window; excessErrors: number | null; message: string;
}
// DashboardResponse.kpis gains:
//   attentionCount: number | null; evaluatedServices: number;
// DashboardResponse gains:
//   attention: { recent: Period; baseline: Period; items: Attention[];
//                insufficient: string[]; hiddenByFilter: number };
// ServiceRow gains:
//   status: 'attention' | 'stable' | 'insufficient';
```

**Chart series.** `seriesStart = max(dataStart, min(startDate, endDate − 13 days))`; the series ends at `endDate`. It holds one entry per selected service per calendar date, with nulls where there is no observation (including dates after `dataEnd`). If `endDate` is before `dataStart`, `series` is empty and `seriesPeriod` is null. Days before `startDate` are context only. Default: 17–30 Oct, with 24–30 Oct selected, so the `web-gateway` gap on 19 Oct is visible. `quality` and `meta` always describe the whole file.

Example core response (abridged: `services`, `series` and `quality` omitted):

```json
{
  "meta": {"services":["auth-api","ledger","search"],"dataStart":"2026-10-01","dataEnd":"2026-10-30"},
  "filters": {"service":"search","startDate":"2026-10-24","endDate":"2026-10-30"},
  "period": {"startDate":"2026-10-24","endDate":"2026-10-30"},
  "previousPeriod": {"startDate":"2026-10-17","endDate":"2026-10-23"},
  "seriesPeriod": {"startDate":"2026-10-17","endDate":"2026-10-30"},
  "kpis": {
    "current":{"requests":1564182,"errors":42156,"errorRatePct":2.695,"observedDays":7,"expectedDays":7},
    "previous":{"requests":1605568,"errors":13495,"errorRatePct":0.8405,"observedDays":7,"expectedDays":7},
    "errorRateChangePts":1.855,"failedRequestsChangePct":212.4}
}
```

| Case | Response |
|---|---|
| Success | 200 |
| Valid range with no records | 200, zero counts, null rate and changes; page shows the empty state, not zeros or a context-only chart |
| Unknown service | 400 `UNKNOWN_SERVICE` |
| Bad date or repeated parameter | 400 `INVALID_PARAMETER` |
| Start after end, or range over 366 days | 400 `INVALID_RANGE` |
| Unknown `/api` route | 404 `NOT_FOUND` |
| Unexpected failure | 500 `INTERNAL`, no stack trace |

Expected service-days count selected services × requested calendar days. For empty selections show no observations rather than a measured zero. From Phase 4: attention uses a fixed 7+7 window ending on `endDate`, independent of `startDate`, with both windows labelled on the card and panel; `attentionCount` is null when the range has no records or nothing is evaluable; an `endDate` outside dataset coverage is insufficient rather than stale.

## 13. UI/UX specification

Light neutral background, white panels, one cool blue accent, amber for attention, always with an icon and words. System font, tabular numerals. No sidebar, gradients or animation.

```
❄ ColdStart · Your first look at what needs attention      Data: 1–30 Oct 2026 (historical)
Operations overview
Check what changed and where to look first.
[Service ▾] [Reset]
┌ Error rate ──────┐ ┌ Failed requests ┐
│ 0.60%  +0.25 pts │ │ 62,655  +82.2%  │
└──────────────────┘ └─────────────────┘
Daily error rate   context 17–23 Oct │ selected 24–30 Oct (shaded)
Services
Service | Error rate | Change | p95 typical | Failed | Requests | Cost
Data note: 241 raw rows, 239 used; details in README
```

**Phase 4 adds:** a "Needs attention" card (`1 of 8`) first in the KPI row, an attention panel with a "View service" button below the KPIs, and a Status column. **Optional extras add:** From/To inputs, table search, expandable data notes, metric toggle.

**Chart:** one daily error-rate line per selected service, over `seriesPeriod`. Shade the selected period and label it in text, stating that earlier days are context and do not count in the figures. Nulls break the line (`connectNulls={false}`). Axis in `%`; tooltip names the service. A one-sentence text summary of the selected period sits below. From Phase 4, flagged lines are strong and others muted.

**Table order:** by error rate. From Phase 4, flagged services first by excess errors. Search (optional) is client-side and case-insensitive.

**Data note (core):** one line built from the API `quality` object, pointing to the README.

| State | Behaviour |
|---|---|
| Initial load | "Loading usage data…" placeholder |
| Refetch | Keep old content, dimmed, marked busy |
| Success | As above |
| API error | Message and Retry |
| Invalid filters | Inline message from the API and Reset |
| Empty result | "No records for these filters" and Reset |
| No earlier period | "No earlier period to compare"; no arrows or zeros |
| Attention not evaluable (Phase 4) | "Not enough history" for the affected services |
| Search matches nothing (optional) | "No services match" in the table only |
| Reset | All services, default 7 days, cleared search if present |

**Responsive:** desktop first (KPIs in a row, full table). Tablet: filters wrap. Mobile: KPIs stack; table scrolls inside its own container.

**Accessibility:** `header`/`main`/`section`, real headings, labelled inputs, visible focus ring, table `th` scopes, `role="status"` for loading, `role="alert"` for errors.

## 14. Component architecture

```
App                 filter state, fetch state
├─ header
├─ Filters
├─ KpiCards
├─ Attention        Phase 4, onView(service)
├─ TrendChart       shaded selected period
├─ ServiceTable
└─ DataNotes        one line; expandable is optional
```

`useState` and `useEffect` are enough. No router or state library.

## 15. Implementation phases

Numbered items 1–15 follow your list; item 16 is the matching prompt in `PHASE_PROMPTS.md`. After every phase the agent reports and stops. Minutes include your review.

### Phase 0: Dataset inspection and planning

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Understand data, fix scope |
| 2 | Priority | P0 |
| 3 | Time | 4 min |
| 4 | Prerequisites | Docs in `docs/`; dataset manually in `data/service-usage.json` |
| 5 | Steps | Codex independently checks hash, counts, metrics and rule results |
| 6 | Files | None (read-only) |
| 7 | Dependencies | None |
| 8 | Commands | None needed |
| 9 | Expected output | Comparison of computed and documented figures |
| 10 | Acceptance | Every figure confirmed or mismatch listed |
| 11 | Verification | Throwaway script outside the repository |
| 12 | Manual checks | Check the quarantined row yourself (line 153) |
| 13 | Troubleshooting | Different file: compare SHA-256 |
| 14 | Skip if short | Nothing |
| 15 | Commit | None (read-only phase) |

### Phase 1: Project initialization

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Empty app that starts |
| 2 | Priority | P0 |
| 3 | Time | 8 min |
| 4 | Prerequisites | Approval; Node 22; dataset file |
| 5 | Steps | git init; package.json; TypeScript, Vite, Tailwind; setup script; health route; proxy; scripts; .gitignore |
| 6 | Files | Root config, `scripts/setup-data.mjs`, `server/index.ts`, `server/app.ts`, `src/*` |
| 7 | Dependencies | react react-dom express recharts lucide-react tsx; dev: vite @vitejs/plugin-react typescript tailwindcss @tailwindcss/vite vitest concurrently @types/* |
| 8 | Commands | `npm install`, `npm run dev` |
| 9 | Expected output | Page loads and shows API health with 241 raw records. The cleaned count in section 12 applies from Phase 2. |
| 10 | Acceptance | One command starts both; setup script behaviour in section 17 checked |
| 11 | Verification | `npm run typecheck`; `npm test`; `curl localhost:3001/api/health` |
| 12 | Manual checks | Open localhost:5173 |
| 13 | Troubleshooting | Port busy; wrong Node; hash mismatch; no network |
| 14 | Skip if short | Lucide |
| 15 | Commit | `chore: scaffold app` |

### Phase 2: Data processing and backend

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Correct numbers over HTTP |
| 2 | Priority | P0 (tests are P1, done here) |
| 3 | Time | 13 min |
| 4 | Prerequisites | Phase 1 |
| 5 | Steps | Types; normalize; metrics; filtering; chart series; routes; validation; first tests |
| 6 | Files | `shared/types.ts`, `server/*`, `tests/normalize.test.ts`, `tests/metrics.test.ts` |
| 7 | Dependencies | None new |
| 8 | Commands | `npm test`, `curl localhost:3001/api/dashboard` |
| 9 | Expected output | Section 10 values |
| 10 | Acceptance | Section 9 counts, section 10 values and chart series rule match |
| 11 | Verification | `npm test`; `npm run typecheck` |
| 12 | Manual checks | Try bad service and reversed dates |
| 13 | Troubleshooting | Date shifts from local time parsing: use UTC or compare strings |
| 14 | Skip if short | API tests |
| 15 | Commit | `feat: add data pipeline and dashboard API` |

### Phase 3: Core frontend

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Usable dashboard |
| 2 | Priority | P0 |
| 3 | Time | 15 min |
| 4 | Prerequisites | Phase 2 |
| 5 | Steps | Fetch; two KPIs; service filter and Reset; chart with context; table; data note; states |
| 6 | Files | `src/*` |
| 7 | Dependencies | None new |
| 8 | Commands | `npm run dev`, `npm run build` |
| 9 | Expected output | Section 13 core layout |
| 10 | Acceptance | Two KPIs; filtering updates KPIs, chart, table together; no attention UI |
| 11 | Verification | `npm run typecheck`; `npm run build` |
| 12 | Manual checks | Filter, reset, stop API, retry; shaded period; 19 Oct gap |
| 13 | Troubleshooting | Blank chart: parent needs a height |
| 14 | Skip if short | Visual refinement |
| 15 | Commit | `feat: add operations dashboard` |

### Phase 4: Deterioration insight

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Point out deterioration |
| 2 | Priority | P1, highest-priority stretch |
| 3 | Time | 8 min |
| 4 | Prerequisites | Phase 3 works |
| 5 | Steps | insights.ts and tests; contract fields; attention KPI, panel, Status column |
| 6 | Files | `server/insights.ts`, `tests/insights.test.ts`, `shared/types.ts`, `server/app.ts`, `src/*` |
| 7 | Dependencies | None new |
| 8 | Commands | `npm test`, `npm run dev` |
| 9 | Expected output | `search` flagged by default |
| 10 | Acceptance | Section 11 results |
| 11 | Verification | `npm test`; curl with `endDate=2026-10-24` (no flags) and `2026-10-10` (insufficient) |
| 12 | Manual checks | View button; service filter hidden-flag note |
| 13 | Troubleshooting | Off-by-one windows |
| 14 | Skip if short | The whole phase, if the core is not working |
| 15 | Commit | `feat: flag deteriorating services` |

### Phase 5: Testing and QA

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Verify, not expand |
| 2 | Priority | P1 |
| 3 | Time | 5 min |
| 4 | Prerequisites | Phases 2–3; Phase 4 only if implemented |
| 5 | Steps | Fill test gaps; typecheck; build; run production; manual pass |
| 6 | Files | `tests/*` |
| 7 | Dependencies | Dev: supertest @types/supertest (only if API tests) |
| 8 | Commands | `npm test`, `npm run typecheck`, `npm run build`, `npm start` |
| 9 | Expected output | All pass |
| 10 | Acceptance | Section 20 met or gaps listed |
| 11 | Verification | Same commands |
| 12 | Manual checks | Section 16 checklist |
| 13 | Troubleshooting | Tests import a listening server: keep app.ts separate |
| 14 | Skip if short | Optional API tests |
| 15 | Commit | `test: cover data handling and API` |

### Phase 6: Documentation and repository

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Reviewer can run and understand it |
| 2 | Priority | P0 |
| 3 | Time | 5 min |
| 4 | Prerequisites | Working app |
| 5 | Steps | README with data quality section; secret check; fresh-copy run; submission drafts |
| 6 | Files | `README.md`, `docs/DECISIONS.md` |
| 7 | Dependencies | None |
| 8 | Commands | `git status`, `git log --oneline` |
| 9 | Expected output | README matches app |
| 10 | Acceptance | Fresh clone runs |
| 11 | Verification | Fresh copy: `npm ci && npm test && npm run typecheck && npm run build` |
| 12 | Manual checks | Follow README literally |
| 13 | Troubleshooting | Missing lockfile; dataset accidentally tracked; setup fails without network |
| 14 | Skip if short | Screenshot |
| 15 | Commit | `docs: add README and decisions` |

### Phase 7: Deployment and submission

| # | Item | Plan |
|---|---|---|
| 1 | Objective | Public repository; submission answers |
| 2 | Priority | P0 public repository; P2 live deployment |
| 3 | Time | 2 min publication; deployment optional, outside budget |
| 4 | Prerequisites | Phase 6; A6 terms review; your approval to push |
| 5 | Steps | Review terms; publish repository; then optionally deploy |
| 6 | Files | Host settings; README link |
| 7 | Dependencies | None |
| 8 | Commands | Build `npm ci && npm run build`; start `npm start` |
| 9 | Expected output | Live page and API |
| 10 | Acceptance | Repository opens signed out; live values match local if deployed |
| 11 | Verification | Open repository signed out; `curl <url>/api/health` if deployed |
| 12 | Manual checks | Open in private window |
| 13 | Troubleshooting | Host omits dev dependencies at build; not binding `PORT` |
| 14 | Skip if short | Live deployment only |
| 15 | Commit | `docs: add live URL` |

## 16. Testing strategy

| File | When | Case | Expected |
|---|---|---|---|
| normalize | Phase 2 | Exact duplicate | One kept, count 1 |
| normalize | Phase 2 | Miscased row conflicting with canonical row | Canonical kept, other quarantined |
| normalize | Phase 2 | Null latency, negative cost | Null; requests and errors kept |
| normalize | Phase 2 | Real file | 241 raw, 239 accepted, 1 missing combination |
| metrics | Phase 2 | (1,000 req, 10 err), (100 req, 10 err) | 20/1100 = 1.818%, not the 5.5% average |
| metrics | Phase 2 | No records; zero requests | Rate null |
| metrics | Phase 2 | Date boundaries | Both ends included |
| metrics | Phase 2 | Chart series, default | 17–30 Oct; KPIs still 24–30 only |
| metrics | Phase 2 | Chart series, `endDate=2026-10-05` | Starts 1 Oct (clamped), ends 5 Oct |
| metrics | Phase 2 | `web-gateway`, 19 Oct | Point present with null values |
| insights | Phase 4 | 1,000 req/day; 5 err/day for 7 days then 20 | Flagged; 0.5% to 2.0%; excess 105 |
| insights | Phase 4 | Unchanged rates; 4 days in one window; zero requests | Stable; insufficient; insufficient |
| insights | Phase 4 | One signal evaluable and not flagging; `endDate` outside coverage | Insufficient |
| insights | Phase 4 | Real data on 12 Oct: `media-resize` has five baseline records and four non-null p95 measurements; its error signal is evaluable and does not flag | Seven stable services, one insufficient (`media-resize`), zero flags |
| api | Optional | Unknown service; reversed range; over 366 days | 400 with code |

Commands: `npm test`, `npm run typecheck`. Without API tests, check error codes with `curl`.

**Manual, core:** default values match section 10; select a service; reset; shaded period and context label; 19 Oct gap for `web-gateway`; stop API and retry; keyboard-only pass; narrow window; by `curl`: reversed range, unknown service, `endDate=2026-10-05`.
**Manual, Phase 4:** `search` flagged by default; filter to another service (hidden-flag note); `curl` with `endDate=2026-10-24` and `2026-10-10`.

## 17. Local execution strategy

Requirement: Node 22.12+ (22.x) and npm.

```
npm ci
npm run dev        # open http://localhost:5173
```

| Script | Command |
|---|---|
| `setup:data` | `node scripts/setup-data.mjs` |
| `predev`, `prestart`, `pretest` | `npm run setup:data` (npm runs these automatically) |
| `dev` | `concurrently -k "tsx watch server/index.ts" "vite"` |
| `test` | `vitest run` (`--passWithNoTests` only until Phase 2) |
| `typecheck` | `tsc --noEmit` |
| `build` | `vite build` |
| `start` | `tsx server/index.ts` (after build; open http://localhost:3001) |

No environment variables are required. No inline `VAR=value` syntax. Windows and macOS runs must be reported as untested unless tried. Resolve paths from the script or module location, not the shell directory.

**Dataset setup script** (`scripts/setup-data.mjs`, Node built-ins only):

- Source: `https://hiring.safeai.global/datasets/service-usage.json`. Target: `data/service-usage.json`.
- Expected SHA-256: `b819e48538d09905f4a7a8b7c9cafab2da390ae0dc642480c698ec87220412c3`, computed over raw bytes.
- File exists and matches: reuse it, with no network request.
- File exists and differs: exit non-zero, leave it untouched, explain how to move it aside.
- File absent: download, check status, hash and that it parses as a JSON array, and only then write it without overwriting.
- Download failure or mismatch: exit non-zero; print URL, target path, expected hash and observed hash if any; tell the user to save the unmodified raw file to that path and rerun.
- Never accept a different hash automatically.

**Phase 1 verified the download.** The hiring URL served bytes matching the SHA-256 independently verified in Phase 0. A sandboxed attempt failed DNS resolution, and manually placing the original file at the target path worked.

**Fresh-clone verification:** with no `data/service-usage.json`, run `npm ci`, `npm test`, `npm run typecheck`, `npm run build`, `npm run dev`. Confirm the download happens once and a second run reuses the file. In a throwaway copy, alter the file and confirm refusal without overwrite.

**Redistribution (A6, pending):** the raw file stays ignored by Git until permission is established.

## 18. Publication and optional deployment

**Publication (required by the brief).** Before the first push, review the hiring terms for permission to publish: raw data, derived figures, these dataset-specific documents (which quote rows and values), tests or README containing such values, and API responses. Permission is not currently established. If the terms are unclear, ask the hiring contact. Git history keeps removed files, so settle this before pushing, not after.

**Deployment (optional, outside the 60 minutes).** One Node web service serving page and API from one origin. A host such as Render fits; check its current free tier and sleep behaviour (not verified). Build `npm ci && npm run build`, start `npm start` (which runs setup), Node 22. A live service exposes API responses derived from the data, so the same terms review applies. Deploy only with your approval.

## 19. Risks and limitations

| Risk or limitation | Response |
|---|---|
| 60 minutes is tight for this scope | Cut order in section 5 |
| Quarantine and negative cost are judgement calls | Disclose on page and README |
| Thresholds tuned on one month | Label heuristic |
| Detection lag of several days | State it; future improvement |
| Historical data mistaken as live | Show coverage dates and "historical" |
| Eight chart lines are hard to read | Service filter; mute unflagged lines from Phase 4 |
| Fresh clone needs network access to the hiring site | Clear error and manual steps |
| Dataset host may be unreachable | Phase 1 verified the download and the manual fallback |
| Publication permission not established (A6) | Review before first push or deployment |
| Date range is API-only unless the optional inputs are built | Say so in the README |
| Field meanings inferred from names | Say so |
| No time zone given | Treat dates as plain calendar labels |

**Candidate future improvement** (confirm against what you build): detect onset earlier with a weekday-aware daily baseline, validated on more history.

## 20. Acceptance criteria

Core:

- From a fresh clone with network access, `npm ci` then `npm run dev` works. Without it, the error gives manual steps.
- `npm ci && npm test` works from a fresh clone, because `pretest` runs setup.
- Setup reuses a valid file and refuses a different one without overwriting.
- Data counts match section 9; original file unchanged and ignored by Git.
- Exactly two KPIs before Phase 4, matching section 10; no attention card, panel or Status column.
- Chart follows the section 12 series rule, marks the selected period and shows the 19 Oct gap; context days change no KPI or table value.
- Service filter changes KPIs, chart and table consistently.
- Loading, error and empty states observed.
- Data quality note on the page and in the README.
- Tests, type check and build pass.
- README describes only what exists.

If Phase 4 ships: three KPIs; `search` flagged by default; nothing flagged for end date 24 Oct; insufficient for 10 Oct.

## 21. Time budget

| Phase | Minutes | Elapsed | Checkpoint |
|---|---|---|---|
| 0 Verification | 4 | 4 | Figures confirmed |
| 1 Setup | 8 | 12 | App starts |
| 2 Data and API | 13 | 25 | Correct API, first tests |
| 3 Dashboard | 15 | 40 | **Submittable core** |
| 4 Insight | 8 | 48 | Insight |
| 5 QA | 5 | 53 | Verified |
| 6 Documentation | 5 | 58 | Ready |
| 7 Publication | 2 | 60 | Public repository |

Indicative, including your review. Live deployment and any optional extras are outside it. Stop rules: if the core is not working at minute 40, finish the core and skip Phase 4; at minute 48 stop features and move to QA, documentation and publication, recording where you stopped.

## 22. Submission checklist

- [ ] Fresh clone installs, tests and starts
- [ ] Page loads, API responds, verified dataset used
- [ ] Metrics, filters, chart, empty and error states checked
- [ ] Data decisions documented
- [ ] Tests, type check, build pass
- [ ] No secrets or employer code; dataset not tracked
- [ ] Hiring terms reviewed before publishing (A6)
- [ ] Repository public
- [ ] README matches implementation
- [ ] Live URL works, if provided
- [ ] Unperformed checks listed

### README plan

Name and description; problem; screenshot placeholder; implemented features; stack; setup including the manual dataset fallback; commands; architecture; API; metric definitions; data issues and cleaning decisions; tests; limitations; one future improvement; coding agent usage.

### Submission drafts (rewrite after building)

- **Built:** "ColdStart is a morning operations dashboard over 30 days of usage data for eight services. It shows error rate and failed requests against the previous period." Add "and flags services that are getting worse" only if Phase 4 ships.
- **Coding agent:** "[Fill in what Codex verified, implemented and tested, and what you changed or discarded.] Claude did the initial planning, data profiling and a document review; ChatGPT independently reviewed the documents and recommended changes."
- **With more time:** use the improvement in section 19 if it still applies.
