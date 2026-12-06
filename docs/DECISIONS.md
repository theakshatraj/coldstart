# ColdStart: Decision log

## Owner decisions

| ID | Question | Decision | Alternative and cost | Status |
|---|---|---|---|---|
| A1 | The `Payments-API` row of 19 Oct | Exclude and disclose the conflicting record | Reassign to `web-gateway`: complete coverage, but rests on inference. Merging into `payments-api` distorts its figures | CONFIRMED (2026-12-05) |
| A2 | `search` cost of −130.28 on 9 Oct | Treat cost as unknown; keep the row's other measurements | Flip the sign (assumes an error) or keep (assumes a credit) | CONFIRMED (2026-12-05) |
| A3 | KPIs | Two core KPIs (error rate, failed requests); services needing attention added in Phase 4 | Swap one for cost | CONFIRMED (2026-12-05) |
| A4 | Attention thresholds | Heuristic: 1.5× and +0.25 points, or 1.5× and +50 ms | More sensitive values (not tested) | CONFIRMED (2026-12-05) |
| A5 | Default view | Latest 7 days against previous 7 | All 30 days: no equal-length preceding period | CONFIRMED (2026-12-05) |
| A6 | Publishing dataset material | Raw dataset ignored by Git until permission is established. Before publication or deployment, review whether the hiring terms allow raw data, derived figures, dataset-specific documentation and API responses | Commit the file, only with permission | PENDING: does not block local development; blocks publication and deployment until reviewed |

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

## Deliberately left out

Authentication, database, routing, state library, uptime or SLO metrics (no such data), region filter (one region per service).

## Tooling record

| Tool | Work performed | Assigned, not yet performed |
|---|---|---|
| Claude | Initial planning, dataset profiling, technical document review, applying the approved revisions | None |
| ChatGPT | Independent document review, proposed amendments, engineering recommendations | None |
| Codex | Read-only Phase 0 verification of SHA-256, dataset structure, cleaning and identity, KPIs, and rule backtest using temporary Python scripts outside the repository. The owner approved the results. Phase 1 scaffolding and setup verification, including download, reuse, altered-file refusal, typecheck, build and local HTTP smoke checks. | Later application phases and application tests |

## Codex suggestions changed or rejected

*Fill in during implementation with real examples only.*

| Phase | Suggestion | What I did | Why |
|---|---|---|---|

## Review history

- ChatGPT review amendments: malformed-row, zero-denominator, partial-signal and range guards; dataset kept ignored; repository publication separated from optional deployment.
- Claude review of those amendments: eight observations on setup before tests, chart context, premature insight states, timing, priorities, KPI counts, the untested download and publication scope. The owner accepted all eight.
- The owner approved the final plan and the independent Phase 0 findings. Phase 0 was read-only and required no commit.
