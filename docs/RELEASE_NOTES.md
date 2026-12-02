# Release Notes

## 0.6.0 — Portfolio readiness (Phase 6) · 2026-11-30

### Added
- **Brands** page: Brand Development Index for all 22 fictional brands across the 8 segments, category filters, rank by segment.
- **Saved Views:** save a report tab and segment from the report header; private per person.
- **Accessibility:** color contrast fixed in light and dark mode (0 axe WCAG AA violations on 25 scans), focus rings on switches, no sideways scrolling at phone width.
- **Security:** sign-in rate limit, security headers on API and web, production start-up check for the JWT secret, `postgres://` URLs accepted.
- **Deployment:** API and web Dockerfiles, `docker compose --profile full`, Render Blueprint (`render.yaml`), GitHub Actions CI, first-start seeding.
- Docs: case study, performance, accessibility, security review, and deployment guide.
- 207 automated tests (161 backend, 46 frontend).

### Not done
- The public demo is deployed at https://audiencelens-pi.vercel.app (Vercel web app, Render API and database, free tiers).

## 0.5.0 — Enterprise workflows (Phase 5) · 2026-11-30

### Added
- **Roles enforced** on every mutating endpoint, with controls hidden for roles that can't use them. Settings shows the permission table (`/api/v1/auth/roles`). Never-published reports are hidden from roles that can't edit.
- **Edit mode:** add widgets from the tab's library, remove, move up and down, change width, and rename.
- **Lifecycle:** Publish or Republish with a change summary, version history, discard unpublished changes. Viewers always see the latest published version at the same URL.
- **Export** the current audience to CSV, Excel (Summary, Behaviors, Demographics, Definitions), or PowerPoint (7 slides with native charts, labeled AI recommendations), with progress and result notifications.
- **Share** dialog with the stable link and what viewers will see.
- **Activation page:** turn simulated destinations on or off, send a segment, watch its status, and read the audit log (operators and administrators).
- Migration `0003` adds `activations`. Published versions now store the full widget layout.
- 198 automated tests (154 backend, 44 frontend).

### Known limitations
- Activation is simulated; no data leaves the app.
- Share links need a demo sign-in; there are no public links.
- Editing covers layout, not each widget's metric settings or a report's segments.

## 0.4.0 — AI assistant (Phase 4) · 2026-11-30

### Added
- **Ask AI panel** (top bar, any page): asks about the report and segment in the URL, or a report picked in the panel. Answers show **Calculated facts** and **AI recommendations** separately, cite metric IDs, list every number used, and show how many statements were checked and removed.
- **AI summary** button on the Persona tab, **suggested questions** for the current segment, and **follow-up** chips after each answer. The conversation keeps up to three earlier turns about the same audience.
- Seven question types: summary, channels, brands, demographics, growth opportunities, comparing two segments (or a segment and the total), and overlap between two segments. Off-topic questions get a help message.
- **Number checker** (`app/ai/grounding.py`) that removes any statement with a number the backend didn't calculate.
- **Mock mode** (default, free) and **Claude mode** (when `ANTHROPIC_API_KEY` is set; default model `claude-opus-5-5`, structured JSON output). Claude failures fall back to the mock answer with a notice.
- `/api/v1/ai/status`, `/api/v1/ai/suggestions`, `/api/v1/ai/ask`; per-user rate limit (`AI_REQUESTS_PER_MINUTE`, default 10); `ai.ask` audit entries.
- 171 automated tests (131 backend, 40 frontend).

### Known limitations
- Claude mode is tested with a simulated client only; it has not been run against the live API.
- Question routing is keyword-based, so unusual phrasing can miss.
- History lives in the browser tab; the rate limit resets when the API restarts.

## 0.3.0 — Advanced analytics (Phase 3) · 2026-11-30

### Added
- **Compare tab:** up to nine audiences (report total plus segments) side by side across 150 rows (110 behaviors, 40 demographic groups). Index or % view, section and text filters, sorting on any column, and a highest-divergence panel.
- **Compare Across Reports tab:** each report's total audience as a column (up to 4 reports), with the number of consumers the reports share.
- **Audience Overlap page:** pairwise heatmap (overlap % or share of row), pair detail with shared, unique, union, overlap %, shared households, a to-scale two-circle chart, and the shared group's strongest behaviors.
- **Cmd/Ctrl+K search** across reports, segments, behaviors, brands, metrics, and widgets, with a segment index filter (over- or under-indexing) and full keyboard navigation.
- **Metric Glossary** page and `/api/v1/glossary`.
- **On-demand custom metrics** in the Persona tab: BDI, lift, household penetration, behavior penetration, relative propensity. Saved per report, recalculated per audience. Only Analytics Consultants and Administrators can add or delete them (first role-enforced action).
- Migration `0002` links custom metrics to reports.
- 120 automated tests (86 backend, 34 frontend).

### Known limitations
- Divergence is a simple index range; it does not test statistical significance.
- Search is keyword matching, not fuzzy or semantic.
- Compare Across Reports compares whole report audiences, not individual segments from different reports.

## 0.2.0 — Core MVP (Phase 2) · 2026-11-30

### Added
- Demo sign-in: sign-in page with one-click role buttons and an email/password form; JWT tokens; bcrypt passwords; `/auth/login`, `/auth/demo-login`, `/auth/me` with a role capability list. Report and dataset endpoints now require sign-in.
- Metric engine (`backend/app/analytics/metrics.py`): audience size, penetration, behavior rate, index, lift, BDI, household penetration, relative propensity, overlap, and distributions, with `null` for anything that cannot be calculated.
- In-memory analytics store loaded once from PostgreSQL (about 0.4 s) with per-segment payload caching.
- Report page with Overview and Persona tabs (`/reports/{slug}`); Compare tabs show a Phase 3 notice.
- Overview tab: 4 KPIs, a rule-based summary, top characteristics, over- and under-indexing behaviors, channels, segment cards sorted by purchase propensity, segment-by-channel heatmap, and demographic charts.
- Persona tab: segment switcher (total audience or any segment), 8 collapsible sections with 21 widgets, scroll-spy navigation, and an "Updated in N ms" readout.
- Widget registry with 11 widget types and shared loading, empty, error, definition, and insight states. Layouts are saved per report and tab in `widget_configs`.
- Latency script: `backend/scripts/measure_latency.py`.
- 90 automated tests (67 backend, 23 frontend).

### Changed
- Index bands now use the rounded index, so a displayed "130" is always labeled over-indexing.
- The role switcher signs in as the chosen demo role instead of only changing the label.

### Known limitations
- Roles are not yet enforced on actions (Phase 5). The summary is rule-based, not AI (Phase 4).
- After re-running `make seed`, restart the API so it reloads the dataset.

## 0.1.0 — Foundation (Phase 1) · 2026-11-30

### Added
- Monorepo with `backend/` (FastAPI), `frontend/` (Next.js), `docs/`, `data/`.
- PostgreSQL schema with 16 tables and the first Alembic migration.
- Seeded synthetic data generator: 25,000 consumers in 19,747 households, 8 segments, 110 behaviors including 22 fictional brands.
- Loader (`make seed`) with demo users, 4 fictional reports, and 5 simulated integrations.
- API: `/health`, `/api/v1/dataset/summary`, `/api/v1/reports`, `/api/v1/reports/{slug}`.
- App shell: collapsible sidebar, top bar with all planned controls, mobile navigation, demo role switcher, light and dark mode.
- Home page with dataset KPIs, segment sizes, and recent reports; Audience Reports list with status badges.
- Design system page: surfaces, segment colors, index scale, status badges, type scale, controls.
- Product documentation set (13 files).
- 35 automated tests (22 backend, 13 frontend).
- Next.js 16 (upgraded from 15 to clear a PostCSS security advisory); `npm audit` clean for production dependencies.

### Known limitations
- Search, AI assistant, Export, Share, Edit, and Publish controls show a "coming in Phase N" notice.
- Role switcher changes the displayed role only; permissions are enforced from Phase 5.
- Overlap, Brands, Saved Views, and Settings pages are placeholders.
