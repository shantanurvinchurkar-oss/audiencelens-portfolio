# Design Decisions

Architecture and product decision records. Each entry: context, decision, alternatives, consequences.

## DD-01 Monorepo
**Decision:** One repository for frontend, backend, data generator, and docs. **Why:** Reviewers see the whole product in one place; one README, one issue tracker. **Alternative:** Separate repos (cleaner deploys, harder to review). **Consequence:** Deploy configs must point each platform at its subfolder.

## DD-02 FastAPI backend instead of Next.js API routes
**Decision:** Python FastAPI service. **Why:** The brief specifies it, and data generation and analytics are more natural in NumPy/pandas. **Alternative:** All-TypeScript app (one deploy, weaker data tooling). **Consequence:** Two deploy targets and CORS configuration.

## DD-03 Trait-driven synthetic data
**Decision:** Generate hidden traits from demographics, then derive segments and behaviors from traits with documented weights. **Why:** Produces realistic, explainable correlations (e.g. premium segment over-indexes on premium brands) rather than noise. **Alternative:** Independent random columns (no insight) or sampling a real dataset (privacy and licensing problems). **Consequence:** Insights reflect the designed weights; documented so nobody mistakes them for real findings.

## DD-04 Multi-segment membership
**Decision:** Consumers can qualify for several segments; a primary segment is also recorded. **Why:** Makes audience overlap meaningful and mirrors how behavioral segments work. **Consequence:** Segment shares sum to more than 100%; the UI says so wherever shares are listed.

## DD-05 Presence rows plus in-memory matrix
**Decision:** Store behaviors as `(consumer_id, attribute_id)` rows in PostgreSQL; load into a boolean NumPy matrix for analytics. **Why:** Normalized storage, fast vectorized metrics at demo scale (about 2.75 MB). **Alternative:** SQL aggregation per request (slower for wide comparisons), wide boolean table (110 columns, awkward to extend). **Consequence:** Memory grows linearly with consumers × behaviors; fine up to roughly 1M consumers.

## DD-06 Widgets as configuration
**Decision:** `widget_configs` rows drive page layout through a frontend registry. **Why:** Enables editing, persistence, and reuse; avoids hardcoded dashboards. **Consequence:** Each widget type needs a typed config schema and shared loading, empty, and error states.

## DD-07 Grounded AI with a mock provider
**Decision:** Backend computes metrics; the model only explains them; a mock provider renders template answers from the same metrics. **Why:** Prevents invented numbers and lets reviewers use the assistant free. **Consequence:** AI answers are limited to supported intents; unsupported questions get a clear fallback.

## DD-08 Hand-added shadcn/ui-style components
**Context:** The shadcn registry host was not reachable from the build environment. **Decision:** Components were written by hand following shadcn/ui conventions (Radix primitives, `cva` variants, Tailwind tokens) in `frontend/src/components/ui/`. **Consequence:** Same ownership model as shadcn (code lives in the repo). Running `npx shadcn add <component>` locally later is compatible.

## DD-09 Visual identity
**Decision:** Neutral ink surfaces with a single "lens teal" action color; data uses a separate, colorblind-validated eight-color categorical order (validated for adjacent-pair separation under common color-vision deficiencies), a blue/red diverging index scale with a gray midpoint, and reserved status colors always paired with icon and label. **Why:** Keeps brand color from competing with data; meets the accessibility requirement that meaning is never color-alone. **Consequence:** Four light-mode series colors sit below 3:1 contrast on white, so charts must carry direct labels or a table view.

## DD-10 MoSCoW over RICE
**Decision:** Prioritize with MoSCoW. **Why:** RICE needs reach and impact estimates; without real users those numbers would be invented. **Consequence:** Ranking relies on a stated assumption about reviewer behavior (see PRD section 13).

## DD-11 Demo authentication
**Decision:** Email/password demo accounts with bcrypt hashes and JWTs; role switcher for demos. **Alternative:** Hosted auth (Clerk, Auth0): stronger, but adds an account dependency for every reviewer. **Consequence:** Not production identity management; documented as a known limitation. In Phase 2 the API returns each role's capabilities from one table (`app/auth/permissions.py`) so the UI and, from Phase 5, the API checks use the same list. The token is stored in browser local storage for simplicity; a production build would use an HTTP-only cookie.

## DD-12 Next.js 16
**Context:** Next.js 15 bundled a PostCSS version with published security advisories (`npm audit`: 1 high, 1 moderate). **Decision:** Upgrade to Next.js 16 during Phase 1, while the codebase is small, and move ESLint to Next 16's native flat config. **Consequence:** `npm audit --omit=dev` reports 0 vulnerabilities. React's stricter hooks lint rules led to a small `useLocalStorage` hook built on `useSyncExternalStore` for persisted UI state (sidebar, demo role).

## DD-13 One payload per tab
**Decision:** Each report tab has one endpoint that returns everything its widgets need; widgets point at a path in that payload. **Why:** A segment switch is one request, not 21, so it stays fast and consistent (every widget shows the same segment at the same moment). **Alternative:** One endpoint per widget: more flexible, but many round trips and partial states during switching. **Consequence:** Payloads are larger (tens of KB); per-widget endpoints may be added later for on-demand metrics.

## DD-14 Layout spans in widget config
**Decision:** Each widget's width (`full`, `half`, `third`, `two_thirds`, `quarter`) is stored in its config, with a default per widget type. **Why:** Layouts become data that Phase 5 editing can change, and rows of widgets line up without gaps. **Consequence:** Spans map to a 12-column grid and collapse to full width on small screens.

## DD-15 Bands on the rounded index
**Decision:** Over- and under-index labels are decided on the whole-number index. **Why:** A value of 129.6 is displayed as 130; labeling it neutral looked like a bug. **Consequence:** The effective cutoffs are 129.5 and 79.5 on the raw value.

## DD-16 Divergence as an index range
**Decision:** Rank differences by highest index minus lowest index across the compared audiences, ignoring cells with fewer than 30 consumers. **Why:** Easy to explain ("Premium shoppers are 5.6x as likely as average, Digital-First about average") and consistent with the index used everywhere else. **Alternative:** Statistical tests (chi-square) or rate differences. Tests need assumptions a demo dataset can't honestly support; rate differences hide big relative gaps in rare behaviors. **Consequence:** Rare groups with large relative gaps can rank highly, so the panel also requires at least 5% of some audience to have the behavior.

## DD-17 One comparison engine for segments and reports
**Decision:** A comparison is a list of columns, each defined as a union of segments. **Why:** Compare and Compare Across Reports share code, tests, and caching. **Consequence:** Cross-report comparison works on whole report audiences; mixing individual segments from different reports would be a small extension.

## DD-19 Check every number after the model writes
**Decision:** The backend calculates metrics first, gives the model only those, then checks each number in each returned statement against them and drops statements that don't match. **Why:** Instructions alone don't guarantee a model never invents a figure; a check after generation does, for numbers. **Alternative:** Trust the prompt, or let the model call tools to fetch data. Trusting the prompt can't be verified; tool calls add latency and still need a check. **Consequence:** Some wording is rejected (for example a number derived in a way the checker doesn't know). The checker accepts rounding, percent vs. index forms, and "N% more likely" from an index; anything else is removed and counted, which the panel shows.

## DD-20 Mock mode uses the same pipeline
**Decision:** Mock mode is a provider that writes from templates, and it runs through the same metric packet, checks, and response as Claude. It is also the fallback when Claude fails, refuses, or returns nothing verifiable. **Why:** Reviewers without a key see the real product flow, and the tests cover the same code path. **Consequence:** Mock answers are less fluent but always grounded; the badge and notices say which mode answered.

## DD-21 Claude request settings
**Decision:** `claude-opus-5-5` by default (configurable), structured JSON output against a schema, low effort, the system prompt cached, and server-side fallback to another model on capacity errors. **Why:** The task is short, structured writing over a small table, so low effort keeps latency and cost down; a schema avoids parsing failures; caching cuts the repeated system prompt's cost. **Consequence:** Not yet measured against the live API (no key used in this project); tested with a simulated client.

## DD-22 Keyword routing to seven question types
**Decision:** Match questions to seven types with keywords, then build a fixed metric set per type. **Why:** Predictable, testable, and free; the model never chooses what data to look at. **Alternative:** Let the model classify the question or call tools. **Consequence:** Unusual wording can route to the wrong type or to "unsupported". A model-based router is a possible later improvement.

## DD-23 Working copy plus published snapshots
**Decision:** Editors change the live `widget_configs` rows (the working copy). Publishing copies them into a `report_versions` snapshot; anyone who can't edit is served the latest snapshot. **Why:** Viewers never see half-finished work, the share URL never changes, and discarding changes is a restore from the snapshot. **Alternative:** Separate draft and published row sets, or a version column on every widget. Both make every read and edit more complex. **Consequence:** Snapshots store whole layouts (a few KB per version); fine at this scale.

## DD-24 Hide unusable controls, enforce on the server
**Decision:** Buttons a role can't use are hidden, and every mutating endpoint checks the role's capability. **Why:** The UI stays uncluttered, and the API is the real boundary (a hidden button is not security). **Consequence:** One permission table (`app/auth/permissions.py`) drives both; Settings shows it, and a test checks they match.

## DD-25 Exports built on the server from the engine
**Decision:** CSV, Excel (openpyxl), and PowerPoint (python-pptx, native charts) are generated by the API from the same analytics functions the pages use, with written insights from the free built-in assistant. **Why:** Exported numbers match the app exactly, and exporting never calls a paid model. **Alternative:** Screenshot-based PDF/PPT from the browser: looks identical but the data can't be reused. **Consequence:** Exports are synchronous (about 0.1 s here); a large deployment would queue them.

## DD-26 Simulated activation with derived status
**Decision:** A send writes one row; its status is computed from its age, and its match rate from a hash of destination and segment. **Why:** Shows a realistic lifecycle and audit trail without a background worker or any external call, and the numbers are reproducible. **Consequence:** Clearly labeled as simulated everywhere it appears.

## DD-27 Docker API on Render, web app on Vercel
**Decision:** Ship the API as a Docker image (migrate, seed once, serve) described by a Render Blueprint, and the web app on Vercel. **Why:** Free tiers, configuration in the repository, and the same image runs locally with `docker compose`. **Alternative:** One platform for both, or serverless functions for the API: the in-memory analytics store needs a long-running process. **Consequence:** Free instances sleep when idle, so the first request can be slow; documented in DEPLOYMENT.md.

## DD-28 Heatmap colors chosen for text contrast
**Context:** The Phase 6 accessibility scan found white numbers on mid-intensity heatmap cells below 4.5:1. **Decision:** Fill hues are set per theme (mid-tone in light mode, deep in dark mode) so the normal text color passes AA at every intensity. **Consequence:** The strongest light-mode cells are slightly less saturated than before.

## DD-18 Custom metrics store definitions, not values
**Decision:** Save the metric type and its behavior; calculate the value whenever it's viewed. **Why:** One definition works for every audience and never goes stale after reseeding. **Consequence:** Viewing is slightly slower than reading a stored value (a few milliseconds at this size).
