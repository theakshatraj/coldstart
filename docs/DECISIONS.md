# ColdStart: Decision log

## Owner decisions

| ID | Question | Decision | Alternative and cost | Status |
|---|---|---|---|---|
| A1 | The `Payments-API` row of 19 Oct | Exclude and disclose the conflicting record | Reassign to `web-gateway`: complete coverage, but rests on inference. Merging into `payments-api` distorts its figures | CONFIRMED (2026-12-05) |
| A2 | `search` cost of −130.28 on 9 Oct | Treat cost as unknown; keep the row's other measurements | Flip the sign (assumes an error) or keep (assumes a credit) | CONFIRMED (2026-12-05) |
| A3 | KPIs | Two core KPIs (error rate, failed requests); services needing attention added in Phase 4 | Swap one for cost | CONFIRMED (2026-12-05) |
| A4 | Attention thresholds | Heuristic: 1.5× and +0.25 points, or 1.5× and +50 ms | More sensitive values (not tested) | CONFIRMED (2026-12-05) |
| A5 | Default view | Latest 7 days against previous 7 | All 30 days: no equal-length preceding period | CONFIRMED (2026-12-05) |
| A6 | Assignment submission material | Keep the original dataset ignored and untracked. The owner approved the source, acquisition URL and hash, reasonable derived figures, dataset-specific tests, screenshots, reviewed technical docs and a live dashboard/API for this submission. | Broader redistribution remains outside this approval. | RESOLVED for assignment submission (2026-12-07) |

## Planning decisions (approved with the plan)

| ID | Decision | Reason |
|---|---|---|
| P1 | No database; load once into memory | 239 cleaned records (independently verified in Phase 0), read only |
| P2 | One `package.json`, one dashboard endpoint plus health | Smallest structure that works |
| P3 | Rate is a ratio of sums | Averaging daily percentages misweights volume |
| P4 | No cross-service or "period" p95 | Percentiles cannot be recombined from daily values |
| P5 | Missing values stay missing | Zero would be a false measurement |
| P6 | Remove only exact duplicates; resolve conflicts explicitly | Identity is date plus service |
| P7 | Deterministic rule, no AI insights | Explainable and testable |
| P8 | Basic data tests built with the backend | A test is an evaluation criterion and time may run out |
| P9 | Setup script obtains the dataset and checks its SHA-256 before dev, start and test | Reproducible without publishing the file |
| P10 | Chart shows at least 14 days ending at the selected end date, with the selected period marked | A 7-day chart hides how the change began |
| P11 | Attention UI and API fields appear only in Phase 4 | An unbuilt feature must not look like missing data |
| P12 | Automatic deterioration detection is the first stretch feature; date inputs, search and refinements come last | Most useful addition within the time budget |

## Local Node runtime

Use Node 22.12+ within the 22.x line. The project enables npm engine validation through `.npmrc`. Phase 1 used Node 22.12.0 with npm 11.11.0 and verified the locked install, typecheck, build, dataset download and reuse, altered-file refusal, direct and proxied health, and built production serving. The Phase 1 Vitest command exited successfully with zero application tests.

On Windows, if the installed `npm.cmd` selects a different Node version, reuse a compatible user-local Node executable and explicitly run the npm CLI with it. The following PowerShell example reuses an existing installation or obtains Node 22.12.0 in npm's user cache and alters PATH only for the current shell.

```powershell
$coldstartNode = (npm.cmd exec --yes --package=node@22.12.0 -- node -p process.execPath)
if ($LASTEXITCODE -ne 0) { throw 'Could not resolve Node 22.12.0.' }
$coldstartNpm = Join-Path (Split-Path -Parent (Get-Command npm.cmd).Source) 'node_modules/npm/bin/npm-cli.js'
$env:Path = (Split-Path -Parent $coldstartNode) + ';' + $env:Path
function Invoke-ColdStartNpm { & $coldstartNode $coldstartNpm @args }

& $coldstartNode --version
Invoke-ColdStartNpm --version
Invoke-ColdStartNpm ci
Invoke-ColdStartNpm test
Invoke-ColdStartNpm run typecheck
Invoke-ColdStartNpm run build
```

Use `Invoke-ColdStartNpm run dev` for development or `Invoke-ColdStartNpm start` after the build. Run either in the repository root.

## Phase 5 QA decisions

- Upgraded only Vitest from 3.2.7 to 5.1.2 as a direct dependency to clear the development-only audit findings. A clean install on Node 22.12.0 passed the suite and typecheck. The full npm audit reported zero findings after the upgrade.
- Recharts and React DOM account for most of the initial JavaScript. The application renders the chart on the default dashboard, so splitting that code into another eagerly loaded file would not reduce first-render JavaScript by itself. The Vite chunk-size warning remains a non-blocking limitation.

## Verification record

The owner approved Phases 0–6 and the Phase 7A read-only audit. The results below are recorded in phase order.

- **Phase 0:** Codex verified the SHA-256, dataset shape, cleaning totals, default metrics, and backtest independently with temporary Python scripts. It recorded the rounded non-search error-ratio maximum and the insufficient latency signal on 12 October.
- **Phase 1:** Verified Node 22.12.0 with npm 11.11.0, the locked install, real dataset download, verified-file reuse, altered-file refusal, manual fallback, direct and proxied health, and built production serving. The temporary Vitest command ran zero tests.
- **Phase 2:** All 14 tests passed. Local HTTP checks verified the cleaned health count, dashboard metrics, series gaps, filtering, and invalid and empty requests.
- **Phase 3:** All 14 tests passed. Chrome verified the core dashboard, filters, cancellation, chart gaps, loading, error and retry, responsive layouts, and production rendering.
- **Phase 4:** All 34 tests passed. HTTP and Chrome checks verified the attention KPI, historical backtest, hidden flags, Inspect, chart emphasis and recovery after API restart.
- **Phase 5:** All 39 tests passed on Vitest 5.1.2. Full and runtime-only npm audits returned zero findings. Chrome verified all service filters and widths from 320 to 1440 px. A clean temporary install downloaded the data and ran the suite. Both local serving modes passed on the refreshed checkout.

- **Phase 6:** Verified a clean copy of the 33 proposed source files on Node 22.12.0 and npm 11.11.0. `npm ci` installed 235 packages and reported zero vulnerabilities. `npm test` downloaded and verified the initially absent data and passed all 39 tests. Typecheck and build passed. Development returned HTTP 200 for the frontend, client module and dashboard on both API paths. Production returned HTTP 200 for the frontend, compiled JavaScript and dashboard on port 3001. No Git clone of the final working-tree snapshot was performed.

- **Phase 7B:** A literal clone of public `master` at `a667e6d2f6ce7e432fac8176aa4a085ee49d90f9` passed install, 39 tests, typecheck, build and both serving modes. The initially absent dataset was downloaded and matched the expected digest. The screenshot and submission documentation were pending local changes during that check.

- **Phase 7C complete (7 December 2026):** Published `39576388e161b77a2846afa431dcba4e1e796d7c` to public `master`. Verified the rendered README and screenshot without signing in. A literal clone of that revision passed install, all 39 tests, typecheck, build, and development and production checks. Its initially absent dataset downloaded and passed SHA-256 verification.

### Historical dataset findings

The assignment file contained **241 raw and 239 accepted records**. The default comparison is **24–30 October 2026** versus **17–23 October 2026**. Overall error rate was **0.60% versus 0.35%**, and failed requests were **62,655 versus 34,393**. Only `search` crossed the default attention thresholds. Its error rate rose from **0.84% to 2.70%**, and its typical daily p95 rose from **264 to 1,102 ms**. The earlier error rate implies about **29,009 excess failures**. The service accounted for about **67.28% of recent failed requests**. These describe the historical assignment data.

The conflicting `Payments-API` row for 19 October resembled `web-gateway` and lined up with its missing observation. A canonical `payments-api` row already existed that day. The resemblance supports an inference, so the decision was to quarantine the ambiguous row and preserve the `web-gateway` gap.

### Publication review

The owner reviewed the original assignment instructions and resolved A6 for the intended submission on 7 December 2026. Reviewed technical documentation may be included when it contains no private chat transcripts, credentials or unnecessary personal information. The approval permits derived results and a live dashboard/API for this submission, while the original dataset stays ignored and untracked. It does not establish an unrestricted dataset redistribution license.

Retain the existing repository and its genuine development history. Staging, committing, pushing and deployment each remain subject to explicit owner approval.

## Deployment record

**Implementation and deployment are complete.** The owner deployed [ColdStart on Render](https://coldstart-048d.onrender.com/) as one Node.js web service. Express serves the compiled React frontend and REST API. Startup setup acquires the dataset when needed and verifies its SHA-256. The service requires no database or API credentials.

- **Live verification (7 December 2026):** The root page, health endpoint, dashboard API, and `?service=search` request returned HTTP 200. Health reported **239 accepted records**. The default dashboard showed **1 of 8** services requiring attention, only `search` flagged, **0.60%** overall error rate, and **62,655** failed requests. Filtering to `search` returned **2.70%** and **42,156** failed requests.
- **Browser verification:** Headless Chrome rendered the eight-service dashboard and verified the service dropdown, Inspect service and Reset. All observed dashboard API requests succeeded. No unexpected console errors were recorded.
- **Hosting limitations:** The checked instance was responsive. On Render Free instances an idle service may need a cold start. Startup depends on access to the dataset host when a verified copy is absent.
- **Assignment submission:** The owner will submit manually.

## Deliberately left out

Authentication, database, routing, state library, uptime or SLO metrics (no such data), region filter (one region per service).

## Tooling record

| Tool | Work performed | Assigned, not yet performed |
|---|---|---|
| Claude | Initial planning, dataset profiling, technical document review, applying the approved revisions | None |
| ChatGPT | Independent document review, proposed amendments, engineering recommendations | None |
| Codex | Independently verified the dataset, implemented the dashboard and API, added and ran tests, performed browser QA, fixed verified defects, published the approved repository changes and checked the owner's live deployment. See the verification and deployment records. | None |

## Codex suggestions changed or rejected

*Fill in during implementation with real examples only.*

| Phase | Suggestion | What I did | Why |
|---|---|---|---|

## Review history

- ChatGPT review amendments: malformed-row, zero-denominator, partial-signal and range guards; dataset kept ignored; repository publication separated from optional deployment.
- Claude review of those amendments: eight observations on setup before tests, chart context, premature insight states, timing, priorities, KPI counts, the untested download and publication scope. The owner accepted all eight.
- The owner approved the final plan and the independent Phase 0 findings. Phase 0 was read-only and required no commit.
