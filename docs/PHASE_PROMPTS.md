# ColdStart: Phase prompts for Codex

Historical phase templates. Pending permissions and unimplemented features mentioned below reflect the point at which each prompt was written. Phases 0–6 and the Phase 7A audit are owner-approved. See README.md for current behaviour and docs/DECISIONS.md for executed checks and the submission-specific A6 resolution. Staging, committing, pushing and deployment require explicit owner approval.
Place these documents in `docs/` and the dataset in `data/service-usage.json` before Phase 0.


## Phase 0: Independent dataset verification

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Independently verify the plan against the real data.

SCOPE
Read-only review. No application code, no files changed in the repository, no dependency installs. Time box: 4 minutes.

TECHNICAL REQUIREMENTS
- Expect the dataset at data/service-usage.json (placed manually). If absent, stop and ask for it. Expected SHA-256: b819e48538d09905f4a7a8b7c9cafab2da390ae0dc642480c698ec87220412c3.
- Write your own checks; do not assume the guide is right.

IMPLEMENTATION INSTRUCTIONS
- Check the hash, row counts, names, dates, duplicates, nulls, negatives and missing service/date pairs (guide sections 4 and 9).
- Inspect the Payments-API row against both payments-api and web-gateway.
- Recompute section 10 values and section 11 rule results from throwaway scripts outside the repository.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- Show your computed numbers next to the guide's.

ACCEPTANCE CRITERIA
- Every figure is confirmed or the mismatch is listed.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: none (read-only phase)

STOP
Stop after Phase 0 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 1: Project initialization and dataset setup

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Create an app that starts with one command and obtains its dataset safely.

SCOPE
Scaffolding, scripts/setup-data.mjs and GET /api/health. No data processing or dashboard UI. Time box: 8 minutes.

TECHNICAL REQUIREMENTS
- Node 22.12+ (22.x), one root package.json, ES modules, strict TypeScript, React + Vite, Tailwind, Express.
- Scripts: setup:data = node scripts/setup-data.mjs; predev, prestart and pretest = npm run setup:data; dev = concurrently -k "tsx watch server/index.ts" "vite"; test = vitest run --passWithNoTests (temporary); typecheck = tsc --noEmit; build = vite build; start = tsx server/index.ts.
- Setup script, Node built-ins only. Source https://hiring.safeai.global/datasets/service-usage.json; target data/service-usage.json; expected SHA-256 b819e48538d09905f4a7a8b7c9cafab2da390ae0dc642480c698ec87220412c3 over raw bytes. Existing matching file: reuse without network. Existing different file: exit non-zero, do not touch it. Absent: download, verify status, hash and JSON array, then write without overwriting. On failure or mismatch: exit non-zero and print URL, path, expected and observed hash, and manual steps. Never accept a different hash; never change the expected hash without my approval.
- API on process.env.PORT or 3001; Vite proxies /api; Express serves dist/ if present. tsx is a runtime dependency. server/app.ts exports the app; server/index.ts listens.

IMPLEMENTATION INSTRUCTIONS
- git init if needed; .gitignore: node_modules, dist, .env*, logs, data/service-usage.json.
- Install only: react react-dom express recharts lucide-react tsx; dev: vite @vitejs/plugin-react typescript tailwindcss @tailwindcss/vite vitest concurrently and needed @types. Check engine compatibility and commit-ready lockfile.
- Write the setup script and a placeholder page showing ColdStart and the health result.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- npm install; npm run typecheck; npm run build; npm test; npm run dev, then request /api/health directly and through the proxy.
- Setup: in a throwaway copy, test a real download with no file, reuse of a valid file, and refusal of an altered file. Never alter the original. Report exactly what the download did; if it could not be tried or failed, say so.

ACCEPTANCE CRITERIA
- One command starts API and page.
- Typecheck, build and test pass.
- Setup behaviour is verified, or each untested or failing case is reported.
- git status does not list the dataset.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: chore: scaffold app and dataset setup

STOP
Stop after Phase 1 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 2: Data processing and backend

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Serve correct, cleaned, aggregated data.

SCOPE
normalize, metrics, chart series, core API contract, shared types, first tests. No UI. No attention fields at all; they arrive in Phase 4. Time box: 13 minutes.

TECHNICAL REQUIREMENTS
- Pure functions; load once at startup.
- Cleaning: validate date, service, safe integer requests>=0, safe integer 0<=errors<=requests (else quarantine). Service = trimmed lowercase. Drop rows identical in every raw field. Identity = (date, service); on differing rows keep the single one whose raw name was already normalized and quarantine the rest, else quarantine all. Invalid, non-finite or negative p95_ms/cost_usd becomes null. Safely quarantine non-object rows; nullable identifiers in quality report; validate region or label unknown. Never fill with zero or drop outliers. No hard-coded row exceptions.
- Error rate = sum(errors)/sum(requests)*100, null if no requests. Typical p95 = median of daily non-null values, per service only. Round only in the UI.
- Dates inclusive, UTC calendar arithmetic; default = last 7 data days; previous period = equal length immediately before, null if it starts before the data. Never use today's date.
- Chart series: seriesStart = max(dataStart, min(startDate, endDate - 13 days)), ending at endDate; one entry per selected service per date with nulls where unobserved; endDate before dataStart gives empty series and null seriesPeriod. KPIs and table use only startDate..endDate.
- Implement the core contract, validation and status codes in guide section 12 exactly, including array query values and the 366-day limit.

IMPLEMENTATION INSTRUCTIONS
- Write shared/types.ts (core contract only), server/normalize.ts, server/metrics.ts and routes in server/app.ts.
- Remove --passWithNoTests. Add the Phase 2 tests in guide section 16.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- npm test; npm run typecheck; curl default, service=search, endDate=2026-10-05, an unknown service, reversed dates.

ACCEPTANCE CRITERIA
- 241 raw, 239 accepted, 1 duplicate, 1 quarantined, 2 null p95, 1 invalid cost, 1 missing pair.
- Default: 62,655 errors, 0.599% rate, previous 34,393 and 0.348%.
- Default seriesPeriod 2026-10-17 to 2026-10-30; endDate=2026-10-05 starts 2026-10-01; web-gateway 2026-10-19 is a null point.
- Errors return the documented codes.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: feat: add data pipeline and dashboard API

STOP
Stop after Phase 2 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 3: Core frontend dashboard

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Make the core workflow usable.

SCOPE
Header, service filter and Reset, exactly two KPI cards (error rate, failed requests), one chart, service table, one-line data note, loading/error/empty states. No attention card, panel or Status column. No date inputs or table search. Time box: 15 minutes.

TECHNICAL REQUIREMENTS
- Follow guide sections 13 and 14. All calculation stays on the server.
- Show data coverage dates and that the data is historical.
- Error rate change in percentage points; failed requests % change; show observed/expected service-days with the comparison.
- Chart: daily error rate per selected service over seriesPeriod; shade and text-label the selected period; say earlier days are context only; nulls break the line; labelled units; text summary.
- Data note: one line from the quality object, pointing to the README.
- Abort stale requests. Labelled controls, visible focus, no colour-only meaning.

IMPLEMENTATION INSTRUCTIONS
- Write src/api.ts, src/format.ts, App and components.
- Add Retry, Reset, empty and error states.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- npm run typecheck; npm test; npm run build; npm run dev. If you have a browser, check filter, reset, API stopped, retry, shaded period, 19 Oct gap, narrow width; otherwise say what was not checked.

ACCEPTANCE CRITERIA
- Two KPIs and no attention UI.
- Service filter updates KPIs, chart and table consistently.
- Context days do not change KPI or table values.
- All states render. Typecheck, build and tests pass.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: feat: add operations dashboard

STOP
Stop after Phase 3 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 4: Deterioration insight

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Point out services getting worse.

SCOPE
Only the deterioration rule, its tests and its UI integration: attention KPI, attention panel, Status column. No date inputs, search, data notes or refinements. Start only if the Phase 3 core works. Time box: 8 minutes.

TECHNICAL REQUIREMENTS
- Recent = 7 days ending on endDate; baseline = previous 7. startDate does not affect it; label both windows. endDate outside dataset coverage = insufficient.
- Flag if error rate >= 1.5x baseline AND +0.25 points, or median daily p95 >= 1.5x AND +50 ms. Need 5 of 7 days per window (and 5 p95 values for latency). Error signal needs positive total requests in both windows. Either signal flags = attention; both evaluable and neither flags = stable (not healthy); otherwise insufficient. evaluatedServices = attention + stable; none evaluated or empty range = null count. Zero baseline: absolute floor only, null ratio.
- Rank by recentErrors - (baselineRatePct/100)*recentRequests, then p95 ratio, then name; null values last.
- Service filter: show only that service and count hidden flags.
- Messages state service, change, comparison dates, size and what to inspect. Never claim a cause or call latency-only excess 'additional failures'. Label thresholds as heuristics.

IMPLEMENTATION INSTRUCTIONS
- Add the Phase 4 contract fields from guide section 12 to shared/types.ts.
- Write server/insights.ts and tests/insights.test.ts (Phase 4 cases in section 16).
- Add the attention KPI, panel with View service button, neutral and insufficient states, Status column, table ordering and flagged-line emphasis.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- npm test; npm run typecheck; npm run build; curl default, endDate=2026-10-24 and endDate=2026-10-10.

ACCEPTANCE CRITERIA
- Default flags only search.
- End 24 Oct flags nothing; end 10 Oct is insufficient.
- Zero requests, partially evaluable signals and out-of-coverage dates behave as specified.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: feat: flag deteriorating services

STOP
Stop after Phase 4 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 5: Testing and quality assurance

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Verify the work and fix real defects.

SCOPE
Tests and bug fixes only. No new features. Time box: 5 minutes.

TECHNICAL REQUIREMENTS
- Tests check behaviour against hand-calculated values, not copies of the implementation.

IMPLEMENTATION INSTRUCTIONS
- Compare tests with guide section 16 and fill the most valuable gaps for what was implemented.
- Run the production build and the manual checklist. API tests are optional.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- npm test; npm run typecheck; npm run build; npm start, then request / and /api/dashboard on port 3001.

ACCEPTANCE CRITERIA
- All commands pass, or failures are reported.
- Each applicable guide section 20 criterion is marked pass, fail or not checked.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: test: cover data handling

STOP
Stop after Phase 5 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 6: Documentation and repository preparation

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Make the repository reviewable.

SCOPE
README, decision log, secret check, fresh-copy run, submission drafts. No features. Time box: 5 minutes.

TECHNICAL REQUIREMENTS
- README follows the plan after guide section 22: concise, only implemented features, data quality issues and cleaning decisions, manual dataset fallback, Node 22.12+, real screenshot or marked placeholder.

IMPLEMENTATION INSTRUCTIONS
- Write README.md.
- Add only real decisions to DECISIONS.md. Leave Codex change/reject entries for me to confirm; update the tooling record only with work actually done.
- Check tracked files for secrets, employer code and the dataset; list files that quote dataset rows or figures for the A6 review.
- Draft the three submission answers with placeholders for my experience.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.

VERIFICATION
- From a fresh copy without data/service-usage.json: npm ci; npm test; npm run typecheck; npm run build; npm run dev. git status.

ACCEPTANCE CRITERIA
- README matches the app.
- Fresh-copy run works or the failure is reported.
- Dataset is not tracked.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: docs: add README and decisions

STOP
Stop after Phase 6 is complete and verified. Wait for my approval. Do not start another phase.
```

## Phase 7: Publication and optional deployment

```text
CONTEXT
ColdStart is a take-home assignment: a small operations dashboard ("Your first look at what needs attention") over data/service-usage.json, 30 days of daily usage for 8 services (fields: date, service, region, requests, errors, p95_ms, cost_usd). The reviewer judges whether it runs, is understandable, is verified and tested. Total build budget is about 60 minutes.

OBJECTIVE
Publish the repository once the terms review and my approval allow it.

SCOPE
Repository publication (time box: 2 minutes). Live deployment is optional, outside the 60 minutes.

TECHNICAL REQUIREMENTS
- Before any push or deployment, I must review whether the hiring terms permit publishing raw data, derived figures, dataset-specific documentation (including docs/, README, tests) and API responses. Do not claim permission exists. Git history retains removed files.
- Deployment, if wanted: one same-origin Node service; build npm ci && npm run build; start npm start; Node 22.12+; no secrets.

IMPLEMENTATION INSTRUCTIONS
- List the affected files and exact publish actions, then WAIT for my confirmation of the A6 review and explicit approval to push.
- Only then publish. Propose a host (check current terms) separately and wait again before deploying.

CONSTRAINTS
- Before changing anything, inspect the repository, then read docs/IMPLEMENTATION_GUIDE.md and docs/DECISIONS.md. If they conflict with the code or this prompt, say so.
- First summarize intended changes, assumptions and risks, then implement.
- Do not rewrite working code from earlier phases without a stated reason.
- Do not overengineer: no database, auth, state library, router or extra layers.
- Never edit data/service-usage.json. Never invent fields or data.
- Do not push, deploy or run destructive Git commands. Commit only if I ask.
- DECISIONS.md: A1-A5 are CONFIRMED; apply them without asking again. A6 is PENDING: it does not block local development; it blocks publication and deployment until the terms are reviewed.
- data/service-usage.json stays ignored by Git.
- Do not add technologies, features or abstractions beyond the guide.
- Pushing and deploying are allowed only after my approval in reply to your proposal.

VERIFICATION
- Open the public repository signed out; if deployed, compare live /api/health and /api/dashboard with local and open the page.

ACCEPTANCE CRITERIA
- A6 review outcome is recorded as I state it.
- Repository is public, or the blocker is reported.
- Live values match local if deployed; otherwise deployment is reported as skipped or failed.

COMPLETION REPORT
Report: what was implemented; files created; files modified; engineering decisions; deviations from the plan; commands executed; actual test results (paste output summaries); known issues; remaining work; suggested commit message; whether each acceptance criterion passed.
Never claim a command, test, build or deployment succeeded unless you ran it and saw it succeed. If you could not run something, say so.
Suggested commit: docs: add live URL

STOP
Stop after Phase 7 is complete and verified. Wait for my approval. Do not start another phase.
```
