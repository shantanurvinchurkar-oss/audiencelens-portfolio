# Test Plan

## Strategy

| Layer | Tool | What it covers | Runs |
|---|---|---|---|
| Unit: data generator | Pytest | Reproducibility, ranges, segment prevalence, designed correlations | `make test` |
| Unit: metric engine (Phase 2) | Pytest | Every formula, including zero denominators and missing values | `make test` |
| API | Pytest + FastAPI TestClient against a separate test database seeded with 2,000 consumers | Status codes, response shapes, business rules (e.g. union vs. sum) | `make test` |
| Frontend unit | Vitest + Testing Library | Formatting, thresholds, accessible labels on badges, widget data helpers, widget registry fallbacks | `make test` |
| End to end (Phase 6) | Playwright | Core journeys per role | `npm run e2e` |
| Performance | `backend/scripts/measure_latency.py` against a running API | p50/p95 of segment-switch requests under documented conditions | manual script |
| Accessibility (Phase 6) | axe-core + manual keyboard pass | WCAG AA contrast, focus, labels | manual |
| AI grounding (Phase 4) | Pytest | Numbers in AI "facts" exist in supplied metrics | `make test` |

## Test data

- Tests never use the development database. API tests reset and seed `audiencelens_test` (set `TEST_DATABASE_URL`).
- Generator tests use seed 42 at 10,000 consumers, plus small populations for speed.

## Current results (Phase 6, 2026-11-30)

| Suite | Result |
|---|---|
| Backend (pytest) | 161 passed (7 new: `test_library.py`, `test_security.py`) |
| Frontend (vitest) | 46 passed |
| Lint, format, and type checks (ruff, eslint, prettier, tsc) | Clean |
| Production build (`next build`) | Succeeds |
| Docker images (API and web) | Build and run locally |
| Accessibility (axe, 25 scans) | 0 violations after fixes ([ACCESSIBILITY.md](ACCESSIBILITY.md)) |
| Dependency audits (`npm audit`, `pip-audit`) | 0 known vulnerabilities |

New tests cover: every private API operation returns 401 without a token (walks the API schema, 40 operations); security headers; sign-in rate limit; production refuses the development JWT secret; errors return only `detail`; Brands BDI equals the custom-metric engine; saved views are private and reject external paths; saved-view naming and brand ranking helpers.

Browser checks (Playwright): page-load and segment-switch timings ([PERFORMANCE.md](PERFORMANCE.md)); keyboard-only paths; no sideways scrolling at 390 px on 10 pages.

Defects caught during Phase 6: 13 of 25 accessibility scans failed color contrast; two home and overlap cards stretched past a phone screen; hidden screen-reader text inside scrolling tables widened the page on phones; `next start` doesn't serve a standalone build (start script now runs the standalone server).

## Results (Phase 5, 2026-11-30)

| Suite | Result |
|---|---|
| Backend (pytest) | 154 passed (23 new in `tests/test_workflow.py`) |
| Frontend (vitest) | 44 passed (4 new in `tests/workflow.test.tsx`) |
| Lint, format, and type checks (ruff, eslint, prettier, tsc) | Clean |
| Production build (`next build`) | Succeeds |

The Phase 5 tests cover: 403 for a Brand Viewer on 10 protected endpoints; cross-role checks; draft-only reports hidden from viewers; edit, then viewers still see the published layout, then publish creates version 2 and viewers see it; discard restores the layout; add, reorder (including invalid orders), and remove; share link; CSV rows equal to the engine; Excel sheets and PowerPoint slides and charts; export validation; activation (off destination refused and logged, simulated matches, history, audit log); status over time; and the roles table. In the browser, each role's journey was run end to end with Playwright (consultant edits and republishes, viewer sees old then new layout with no edit controls, PowerPoint download, operator send reaching Delivered). The PowerPoint was also converted with LibreOffice and checked visually.

### Performance (measured 2026-11-30)

| Request | n | p50 | p95 | Max |
|---|---|---|---|---|
| Export CSV | 3 | 78 ms | 279 ms | 279 ms |
| Export Excel | 3 | 92 ms | 159 ms | 159 ms |
| Export PowerPoint | 3 | 110 ms | 181 ms | 181 ms |

Three exports per format (total audience and two segments); the first of each is slower because it calculates the audience for the first time. Other timings in the same run were in line with Phase 4 (persona cached p50 5 ms, compare 2 uncached p50 29 ms, AI ask mock p50 23 ms).

Defects caught during Phase 5: PowerPoint bar charts started their axis at 160, which exaggerated differences (now start at zero); widget edit toolbars were too cramped on quarter-width widgets.

## Results (Phase 4, 2026-11-30)

| Suite | Result |
|---|---|
| Backend (pytest) | 131 passed (45 new in `tests/test_ai.py`) |
| Frontend (vitest) | 40 passed (6 new in `tests/ai.test.tsx`) |
| Lint, format, and type checks (ruff, eslint, prettier, tsc) | Clean |
| Production build (`next build`) | Succeeds |

What the AI tests cover: question routing for all seven types and an unsupported question; the number checker accepting rounding, percent, index, compact (5.5K), and "N% more likely" forms and rejecting invented numbers and unknown metric IDs; mock answers for 7 questions x 3 audiences with zero removed statements; packet values equal to the metric engine's; the Claude provider with a simulated client (request shape, invented number removed, unverifiable answer, connection error, unreadable reply, and refusal all falling back to mock); and the endpoint (sign-in, 404, 422, unsupported, rate limit, audit row). The live Claude API was not called.

### Performance (measured 2026-11-30, mock mode)

`backend/scripts/measure_latency.py` now also asks the seven question types once each for the total audience (kept under the 10-per-minute limit).

| Request | n | p50 | p95 | Max |
|---|---|---|---|---|
| AI ask, mock mode | 7 | 18 ms | 58 ms | 58 ms |

The slowest mock questions are summary and demographics (about 40 to 60 ms), which calculate every behavior and demographic group. Claude mode adds the model's response time, which was not measured.

Defects caught during Phase 4: the Ask AI panel rendered only about 230 px tall because the blurred top bar became its positioning container (fixed by rendering it in a portal).

## Results (Phase 3, 2026-11-30)

| Suite | Result |
|---|---|
| Backend (pytest) | 86 passed |
| Frontend (vitest) | 34 passed |
| Lint, format, and type checks (ruff, eslint, prettier, tsc) | Clean |
| Production build (`next build`) | Succeeds |

### Performance (measured 2026-11-30, same conditions as Phase 2)

Report: Total Market Consumer Landscape (8 segments), 20 rounds, API restarted first.

| Request | n | p50 | p95 | Max |
|---|---|---|---|---|
| First request after API start (includes loading the dataset) | 1 | — | — | 681 ms |
| Compare, 2 segments, first request (computed) | 28 | 28 ms | 32 ms | 71 ms |
| Compare, 9 columns, first request | 1 | — | — | 50 ms |
| Compare, 9 columns, repeat (cached) | 20 | 4 ms | 5 ms | 6 ms |
| Overlap pair, first request | 28 | 7 ms | 7 ms | 10 ms |
| Search | 60 | 6 ms | 9 ms | 11 ms |
| Persona, first request per segment | 8 | 93 ms | 96 ms | 96 ms |

Persona timings vary between runs on this shared machine (152 ms p50 in the Phase 2 run, 93 ms here).

Defects caught during Phase 3: search keyboard navigation stopped working after clicking a filter (focus stayed on the button); search links went to the first report containing a segment rather than the one being viewed; custom metrics could be added twice.

## Results (Phase 2, 2026-11-30)

| Suite | Result |
|---|---|
| Backend (pytest) | 67 passed |
| Frontend (vitest) | 23 passed |
| Lint, format, and type checks (ruff, eslint, prettier, tsc) | Clean |
| Production build (`next build`) | Succeeds |

### Performance (measured 2026-11-30)

Conditions: cloud development container with 4 vCPUs, API and PostgreSQL 16 (Docker) on the same machine, 25,000 consumers, single uvicorn worker, no other load. Timings are server round trips from the same machine, not end-to-end browser times. Report: Total Market Consumer Landscape (8 segments), 20 rounds.

| Request | n | p50 | p95 | Max |
|---|---|---|---|---|
| First overview request after API start (includes loading the dataset into memory) | 1 | — | — | 714 ms |
| Persona, first request per segment (computed) | 8 | 152 ms | 158 ms | 158 ms |
| Persona, repeat requests (cached) | 160 | 4 ms | 6 ms | 10 ms |

In the browser, one segment switch in a production build showed "Updated in 251 ms" (single observation, including network and rendering). The 500 ms p95 target in US-12 is met for server time under these conditions; it has not been measured on the hosted deployment yet (Phase 6).

Defects caught during Phase 2: index labels disagreeing with rounded numbers (129.6 showed "130" but was labeled neutral), a chart that rendered blank in screenshots because of entry animation, and a store load that took 8.9 s before switching to a grouped query (now about 0.4 s).

## Results (Phase 1, 2026-11-30)

| Suite | Result |
|---|---|
| Backend (pytest) | 22 passed |
| Frontend (vitest) | 13 passed |
| Lint and type checks (ruff, eslint, tsc) | Clean |

One defect was caught by tests during Phase 1: compact formatting showed `999990` instead of `1.0M`. Fixed and covered by a regression test.

## Manual validation checklist

See the "How to validate Phase 3", "Phase 2", and "Phase 1" sections of the README.
