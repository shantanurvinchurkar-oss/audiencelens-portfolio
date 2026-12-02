# AudienceLens

**AI-powered audience intelligence on a fully synthetic dataset.** AudienceLens helps marketing teams see who their most valuable consumers are, how segments differ, and which channels to prioritize, with every number traceable to its formula and an AI assistant that only explains numbers the platform has calculated.

> **Independent portfolio project.** AudienceLens was built with AI-assisted development as a product management portfolio piece. All consumers, brands, segments, and marketing integrations are synthetic. It is not affiliated with, and was not built for, any employer or client.

**Status:** All six phases built and tested. Deployed as a free-tier demo (Vercel web app, Render API and database); see [DEPLOYMENT.md](docs/DEPLOYMENT.md). See the [roadmap](docs/PRODUCT_ROADMAP.md).
**Live demo:** [audiencelens-pi.vercel.app](https://audiencelens-pi.vercel.app) (one-click demo sign-in; the free API sleeps when idle, so the first load can take about a minute) · **Case study:** [CASE_STUDY.md](docs/CASE_STUDY.md)

![Report overview](docs/screenshots/report-overview.png)

| Compare | Overlap | Search | Ask AI |
|---|---|---|---|
| ![Compare tab](docs/screenshots/compare.png) | ![Audience overlap](docs/screenshots/overlap.png) | ![Search](docs/screenshots/search.png) | ![AI assistant](docs/screenshots/ai-assistant.png) |

| Edit mode | Publish and versions | Activation | Brands |
|---|---|---|---|
| ![Edit mode](docs/screenshots/edit-mode.png) | ![Publish dialog](docs/screenshots/publish.png) | ![Activation](docs/screenshots/activation.png) | ![Brands](docs/screenshots/brands.png) |

## Why it exists

Marketers often get audience numbers without denominators, compare segments by rebuilding spreadsheets, and are offered AI summaries that may invent figures. AudienceLens is designed around three answers: explainable metrics, comparison as the default, and grounded AI. Read the [PRD](docs/PRD.md).

## Features

| Feature | Status |
|---|---|
| Seeded synthetic dataset: 25,000 consumers, 8 segments, 110 behaviors, 22 fictional brands | ✅ Phase 1 |
| App shell: collapsible sidebar, top bar, light/dark mode | ✅ Phase 1 |
| Report catalog with status, rounded sizes, exact-value tooltips | ✅ Phase 1 |
| Design system (segment colors, index scale, status badges) | ✅ Phase 1 |
| Demo sign-in by role (JWT), signed-in-only API | ✅ Phase 2 |
| Metric engine: index, penetration, BDI, lift, household penetration, overlap | ✅ Phase 2 |
| Overview tab: KPIs, calculated summary, top signals, channels, segment cards, heatmap | ✅ Phase 2 |
| Persona tab: 8 sections, 21 widgets, segment switcher, scroll-spy navigation | ✅ Phase 2 |
| Widget registry: tabs render saved widget layouts from the database, 11 widget types | ✅ Phase 2 |
| Compare tab: up to 9 audiences side by side, index per cell, highest-divergence panel | ✅ Phase 3 |
| Compare Across Reports, with audience overlap between reports | ✅ Phase 3 |
| Audience Overlap page: heatmap, to-scale two-circle chart, shared-consumer profile | ✅ Phase 3 |
| Cmd/Ctrl+K search with index filters and keyboard navigation; metric glossary | ✅ Phase 3 |
| On-demand custom metrics (BDI, lift, household penetration, penetration, relative propensity) | ✅ Phase 3 |
| Ask AI panel: grounded answers that separate calculated facts from AI recommendations, with every number checked | ✅ Phase 4 |
| AI summary of any audience, suggested and follow-up questions, free mock mode (no API key) | ✅ Phase 4 |
| Roles enforced by the API on every action; hidden controls for roles that can't use them; permission table in Settings | ✅ Phase 5 |
| Edit mode: add, remove, reorder, resize, and rename widgets | ✅ Phase 5 |
| Draft, publish, republish with change summaries, version history, discard changes; viewers only see published versions | ✅ Phase 5 |
| Export to CSV, Excel (with definitions), and PowerPoint (summary deck with charts); share links | ✅ Phase 5 |
| Simulated activation: fictional destinations, segment sends with status, audit log | ✅ Phase 5 |
| Brands page (BDI for every brand by segment) and private Saved Views | ✅ Phase 6 |
| Accessibility review (0 automated WCAG AA violations on 25 scans), security review, performance report | ✅ Phase 6 |
| Docker images, CI workflow, Render and Vercel deployment config | ✅ Phase 6 (deployed: [live demo](https://audiencelens-pi.vercel.app)) |

## Tech stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui-style components (Radix) · Recharts · TanStack Query · FastAPI · SQLAlchemy 2 · Alembic · PostgreSQL 16 · NumPy/pandas · Anthropic Claude API (optional) · Pytest · Vitest

## Architecture

```mermaid
flowchart LR
  FE[Next.js frontend] -- REST/JSON --> API[FastAPI]
  API --> AN[Analytics engine]
  API --> AI[AI orchestrator]
  AN --> DB[(PostgreSQL)]
  AI -- metrics only --> LLM[Claude API or mock]
  GEN[Synthetic generator] --> DB
```

Details: [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) · decisions: [DESIGN_DECISIONS.md](docs/DESIGN_DECISIONS.md)

## Quick start

**Prerequisites:** Docker, [uv](https://docs.astral.sh/uv/) (Python), Node.js 20+.

```bash
cp .env.example .env      # defaults work locally; no API key needed
make setup                # install backend and frontend dependencies
make db                   # start PostgreSQL in Docker
make seed                 # create tables and load synthetic data (~20 s)
make dev                  # API on :8000, web app on :3000
```

Or run everything in containers: `docker compose --profile full up --build`.

Open http://localhost:3000 and pick a demo role on the sign-in page. API docs: http://localhost:8000/docs.

If you run `make seed` again while the API is running, restart the API (`make api`): it keeps the dataset in memory for fast segment switching.

## Environment configuration

All settings are environment variables; see [`.env.example`](.env.example). Never commit `.env`.

### AI modes

| Mode | When | Cost |
|---|---|---|
| **Mock** (default) | `ANTHROPIC_API_KEY` is empty | Free. Answers are written from templates using the same calculated metrics. |
| **Claude** | `ANTHROPIC_API_KEY` is set | Paid per request by the key's owner. Model from `ANTHROPIC_MODEL` (default `claude-opus-5-5`). |

In both modes the backend calculates the metrics first, sends only those numbers to the model, and removes any statement whose numbers it can't match to them. If Claude is unavailable, refuses, or returns nothing verifiable, the app shows the mock answer and says so. `AI_REQUESTS_PER_MINUTE` (default 10) caps questions per user.

## Synthetic data

Reproducible with a seed, trait-driven so segments differ in explainable ways. Full method: [data/README.md](data/README.md). Dictionary and metric formulas: [DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md).

## Demo roles

| Role | Email | Can |
|---|---|---|
| Brand Viewer | viewer@audiencelens.demo | View, export, share, ask AI |
| Analytics Consultant | consultant@audiencelens.demo | Build, configure, publish |
| Activation Operator | operator@audiencelens.demo | Manage simulated activations |
| Administrator | admin@audiencelens.demo | Everything |

Demo password for all: `demo1234` (demo data only). The sign-in page has one-click buttons for each role; switch roles later from the profile menu. The API enforces each role's permissions; see **Settings** in the app for the full table.

## Testing

```bash
make test    # pytest (backend) + vitest (frontend)
make lint    # ruff, eslint, tsc
```
API tests use a separate `audiencelens_test` database. See [TEST_PLAN.md](docs/TEST_PLAN.md).

## Quality at a glance

| | Result | Details |
|---|---|---|
| Automated tests | 207 passing (161 backend, 46 frontend) | [TEST_PLAN.md](docs/TEST_PLAN.md) |
| Segment switch in the browser | p95 226 ms (target under 500 ms), measured on the development machine | [PERFORMANCE.md](docs/PERFORMANCE.md) |
| Accessibility | 0 axe WCAG 2.1 AA violations on 25 scans, light and dark; keyboard and phone-width checks | [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) |
| Security | 0 known vulnerable dependencies; sign-in enforced on all 40 private API operations | [SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) |

## How to validate Phase 6

1. Open **Brands**: every fictional brand with its Brand Development Index per segment. Click a segment's column header to rank brands for it, and a cell to open that segment's persona.
2. On any report, pick a tab and segment and click **Save view**, then open **Saved Views**. Sign in as another role: the view isn't there.
3. Toggle dark mode and check that badges and heatmaps stay readable. Narrow the browser to phone width: pages don't scroll sideways.
4. Run `docker compose --profile full up --build` and open http://localhost:3000 (stop `make dev` first).
5. Read [CASE_STUDY.md](docs/CASE_STUDY.md), [PERFORMANCE.md](docs/PERFORMANCE.md), [ACCESSIBILITY.md](docs/ACCESSIBILITY.md), and [SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md).

## How to validate Phase 5

1. Sign in as **Analytics Consultant**, open **Total Market Consumer Landscape**, and click **Edit** in the top bar. Each widget gets move, width, rename, and remove controls, and there is an **Add widget** button at the end of each grid.
2. Rename a widget and move another. The status badge changes to **Unpublished changes**.
3. Switch to **Brand Viewer** from the profile menu and open the same report: the old layout is still shown, and there are no Edit or Publish buttons.
4. Switch back to Analytics Consultant, click **Republish**, write a change summary, and publish. The version history lists it. As Brand Viewer, the report now shows the new layout at the same URL.
5. Edit again, then use **Republish > Discard changes** to return to the published layout.
6. As any role, use **Export** on a Persona page to download CSV, Excel, and PowerPoint for that segment, and check that the numbers match the page. Use **Share** to copy the stable link.
7. Sign in as **Brand Viewer** and confirm the draft-only **Golden Orchard Organics Shopper Study** doesn't appear in the report list.
8. Sign in as **Activation Operator** and open **Activation**. Turn on a destination, send a segment, and watch the status go from Queued to Processing to Delivered (about 10 seconds). The send and the toggle appear in the audit log.
9. Open **Settings** to see the permissions table the API enforces.

## How to validate Phase 4

No API key is needed: the app runs in mock mode, and the panel's badge says "Demo mode: built-in answers".

1. Sign in as any role, open **Total Market Consumer Landscape**, go to **Persona**, and pick **Digital-First Consumers**.
2. Click **AI summary** (right of the segment picker). The **Ask AI** panel opens and answers. Check that "Calculated facts" and "AI recommendations" are separate sections.
3. Pick one fact, for example "Trusts influencer recommendations: 58% ... (index 199)", and compare it with the same row on the Persona page. They should match.
4. Expand **Numbers used**: it lists every metric the backend calculated for this answer, with the audience and the all-consumer value. Cited IDs in brackets (for example `[m8, m9]`) point to rows here.
5. Click a follow-up chip, then type your own question, for example "Compare Digital-First Consumers and Value-Conscious Shoppers" or "How much do Brand Loyalists and Premium Product Enthusiasts overlap?".
6. Ask something off-topic ("What's the weather?"). The assistant says what it can answer instead of guessing.
7. Switch the segment on the Persona page and ask again: the panel shows the new audience above the next question.
8. Open **Ask AI** from the home page: a picker chooses which report to ask about.
9. Ask 11 questions within a minute: the 11th is refused with a "try again shortly" message.

## How to validate Phase 3

1. Sign in as **Analytics Consultant** and open **Total Market Consumer Landscape**, then the **Compare** tab. Nine columns appear (total plus 8 segments). Click segment chips to drop to 2 to 4 audiences; the 10th can't be added.
2. Read the **Highest divergence** panel, then pick a section chip (for example *Media and Online Behavior*): the panel updates to that section. Sort the table by any column; switch between **Index** and **% of audience**.
3. Open **Compare Across Reports** on the Peakform report: it shows how many consumers the two reports share and compares the two audiences row by row.
4. Open **Audience Overlap** in the sidebar. Click a heatmap cell: the pair detail shows shared, unique, union, overlap %, shared households, and what the shared consumers look like. Check that shared + only-in-A equals A's size.
5. Press **Cmd+K** (Mac) or **Ctrl+K** (Windows). Type "gaming", use the arrow keys, press Enter. On a segment's Persona page, open search and click **Over-indexing (130+)** to list that segment's strongest behaviors.
6. On the Persona tab, go to **On-demand metrics**, click **Add metric**, choose BDI and a brand, and add it. Switch segments: the value recalculates. Sign in as Brand Viewer: the metric is visible but there is no Add or Delete button.
7. Open **Metric Glossary** in the sidebar for every formula and denominator.

## How to validate Phase 2

1. Open http://localhost:3000. You are sent to the sign-in page. Click **Analytics Consultant**.
2. Open **Audience Reports** and then **Total Market Consumer Landscape**. The Overview tab shows 4 KPIs, a calculated summary, top characteristics, channels, 8 segment cards, and a channel heatmap.
3. Hover the ⓘ icon on any widget: it explains the metric. Hover the Audience size number to see the exact count.
4. Click a segment card. The Persona tab opens for that segment.
5. Use the segment selector in the sticky bar to switch segments. The readout shows "Updated in N ms" and the page does not go blank while it loads.
6. Click a section name on the left: the page scrolls there and the active section highlights. Collapse a section with its chevron.
7. Check a few indexes: blue badges are 130 and over, red are under 80, grey in between. In the brand table, sort by any column.
8. Open the profile menu, choose **Sign out**, and confirm you return to the sign-in page. Visiting http://localhost:8000/api/v1/reports without signing in returns 401.
9. `make test` and `make lint` pass. Optional: `cd backend && uv run python scripts/measure_latency.py` prints segment-switch timings.

## How to validate Phase 1

1. `make seed` prints 25,000 consumers, 19,747 households, 110 attributes.
2. http://localhost:8000/health returns `"database": "ok"`.
3. Home shows 25.0K consumers; hovering shows "Exactly 25,000 consumers".
4. Segment sizes list 8 colored segments; shares add to more than 100% (explained on screen).
5. Audience Reports lists 4 reports with Published, Draft, and Unpublished changes badges.
6. Collapse the sidebar, reload: it stays collapsed. Toggle dark mode.
7. Switch role in the profile menu; a toast confirms it.
8. `make test` passes.

## Documentation

[PRD](docs/PRD.md) · [Vision](docs/PRODUCT_VISION.md) · [Personas](docs/USER_PERSONAS.md) · [User stories](docs/USER_STORIES.md) · [Acceptance criteria](docs/ACCEPTANCE_CRITERIA.md) · [Roadmap](docs/PRODUCT_ROADMAP.md) · [Architecture](docs/SYSTEM_ARCHITECTURE.md) · [Data dictionary](docs/DATA_DICTIONARY.md) · [API](docs/API_DOCUMENTATION.md) · [Test plan](docs/TEST_PLAN.md) · [Release notes](docs/RELEASE_NOTES.md) · [Product metrics](docs/PRODUCT_METRICS.md) · [Design decisions](docs/DESIGN_DECISIONS.md) · [Case study](docs/CASE_STUDY.md) · [Performance](docs/PERFORMANCE.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Security](docs/SECURITY_REVIEW.md) · [Deployment](docs/DEPLOYMENT.md)

## Known limitations

- Not deployed yet, so there is no public demo link.
- Activation is simulated: no data leaves the app, and match rates are a fixed formula, not a real destination's response.
- Share links require signing in to the demo; there are no public links.
- Editing changes layout (which widgets, order, width, title), not a widget's metric settings. Report segments can't be edited in the app.
- The summary on the Overview tab is calculated from rules; the AI summary is in the Ask AI panel.
- Live Claude mode is tested with a simulated client only. It has not been run against the real API in this project, because that costs money and needs a key.
- The assistant answers seven question types (summary, channels, brands, demographics, opportunities, compare, overlap). It keyword-matches questions to those types, so unusual wording can miss.
- Conversation history is kept in the browser tab only, and the rate limit is in memory (resets when the API restarts).
- Demo authentication is not production identity management.
- Insights reflect the generator's designed weights, not real consumer behavior.

## License

[MIT](LICENSE)

## Confidentiality disclaimer

AudienceLens is an original, independent work. It contains no employer or client names, internal APIs, proprietary code, screenshots, or confidential data. All data is synthetic, all brand and integration names are fictional, and any resemblance to real organizations is unintentional.
