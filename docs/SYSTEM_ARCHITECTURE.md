# System Architecture

AudienceLens is a three-tier web application: a Next.js frontend, a FastAPI backend, and PostgreSQL. The AI model sits behind the backend and only ever sees numbers the backend has calculated.

```mermaid
flowchart TB
  subgraph Browser
    FE["Next.js frontend (Vercel)<br/>App shell · widget registry · Recharts · Cmd+K · AI panel"]
  end
  subgraph API["FastAPI backend (Render)"]
    AUTH["Auth and roles<br/>JWT · 4 demo roles"]
    AN["Analytics engine<br/>index · BDI · lift · overlap"]
    REP["Reports and exports<br/>versions · CSV/XLSX/PPTX · simulated activation"]
    AI["AI orchestrator<br/>retrieve metrics → prompt → label facts vs. recommendations"]
  end
  DB[("PostgreSQL 16")]
  GEN["Synthetic data generator<br/>seeded"]
  LLM["Claude API<br/>or mock provider"]
  FE -- "REST/JSON + token" --> API
  AN -- SQL --> DB
  REP -- SQL --> DB
  GEN -- seeds --> DB
  AI -- "grounded prompt" --> LLM
  AI --> AN
```

## Components

| Component | Tech | Responsibility |
|---|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui-style components on Radix, Recharts, TanStack Query | UI, routing, caching API responses, theming |
| API | FastAPI, Pydantic, SQLAlchemy 2, Alembic | HTTP endpoints, validation, auth, orchestration |
| Analytics engine | NumPy, pandas | Metric calculation on an in-memory behavior matrix loaded from PostgreSQL |
| AI orchestrator | Anthropic SDK (Claude, structured JSON output), mock provider | Grounded question answering and summaries |
| Database | PostgreSQL 16 | Source of truth for data, reports, widgets, users, audit log |
| Generator | NumPy | Seeded synthetic data (see `data/README.md`) |

## Data flow: segment switch (implemented in Phase 2)

```mermaid
sequenceDiagram
  participant U as User
  participant FE as Frontend
  participant API as FastAPI
  participant C as Metric cache
  participant DB as PostgreSQL
  U->>FE: Select segment
  FE->>API: GET /api/v1/reports/{slug}/persona?segment=...
  API->>C: Lookup (report, segment)
  alt cache miss
    API->>DB: Load memberships + behavior matrix (once per process)
    API->>API: Compute rates, indexes, distributions (vectorized)
    API->>C: Store
  end
  API-->>FE: Widget payloads (values + definitions + denominators)
  FE-->>U: Widgets re-render
```

Implementation notes:
- The store (`app/analytics/store.py`) loads consumers, demographics, segment memberships, and behaviors with two grouped queries, about 0.4 s for 25,000 consumers. It is loaded on the first request and kept for the life of the process, so restart the API after reseeding.
- Each tab has one payload endpoint. Widgets don't call the API themselves: each saved widget names a `data_source` path inside the payload, and the frontend registry picks the component by `widget_type`. Adding a widget means adding a row and, if needed, a component, not a new endpoint.
- Payloads are cached in memory per (report segments, segment). Measured timings are in [TEST_PLAN.md](TEST_PLAN.md).
- The frontend caches each segment's payload with TanStack Query, prefetches on hover in the segment selector, and keeps the previous segment visible while the next one loads.

## Comparison engine (Phase 3)

`app/analytics/compare.py` treats every comparison as a list of columns, where each column is the union of some segments. The Compare tab passes segments (or `total`), and Compare Across Reports passes each report's segment list, so both use the same code and results. Rows are computed with one vectorized pass per column over the behavior matrix plus demographic groups, then cached per column set.

Overlap uses the same boolean masks: shared = A AND B, union = A OR B. Search reads segment, behavior, and brand names from the in-memory store and reports and widgets from PostgreSQL, so it needs no separate index at this size.

## Data flow: grounded AI answer (Phase 4)

Code: `backend/app/ai/` (`context.py`, `providers.py`, `grounding.py`, `assistant.py`), endpoint `app/api/routes_ai.py`, panel `frontend/src/components/ai/`.

1. The user asks a question in the Ask AI panel. The panel sends the current report and segment (read from the URL) and up to three earlier turns about the same audience.
2. `context.py` matches the question to one of seven types (summary, channels, brands, demographics, opportunities, compare, overlap) and names any segments mentioned. Unsupported questions stop here with a help message.
3. The analytics engine calculates the metrics for that type (for example, channel rates and indexes for the audience and for all consumers). Each gets an ID (`m1`, `m2`, ...).
4. The provider writes the answer. **Mock:** templates fill in the metrics. **Claude:** the model receives only the question, the metrics table, and instructions to cite metric IDs, never invent figures, and separate facts from recommendations. It returns JSON that matches a schema.
5. `grounding.py` checks every number in every statement against the metrics (allowing rounding, percent and index forms, and "N% more likely" from an index). Statements with unmatched numbers or unknown metric IDs are removed. If no fact survives from Claude, or Claude fails, the mock answer is used and the user is told.
6. The response returns facts, recommendations, follow-up questions, the full metrics table with a `cited` flag, and the check results. The request is audited (`ai.ask`).

## Report lifecycle and workflows (Phase 5)

- **Edit:** `app/api/routes_workflow.py` changes `widget_configs` (add from the tab's widget library, remove, reorder, resize, rename). Each change marks a published report as `updated_draft` and writes an audit row.
- **Publish:** `app/workflow/lifecycle.py` snapshots the working copy into `report_versions` (version + 1, change summary). `GET /widgets` serves editors the working copy and everyone else the latest snapshot. Discard restores the working copy from that snapshot.
- **Visibility:** a router dependency returns 404 for never-published reports unless the caller can edit.
- **Export:** `app/workflow/export.py` builds one data set from the analytics engine (behaviors, demographics, built-in assistant summary) and renders CSV, Excel, or PowerPoint.
- **Activation:** `app/api/routes_activation.py` toggles simulated destinations, records sends in `activations`, and serves the audit log.

## Key decisions

Recorded with alternatives in [DESIGN_DECISIONS.md](DESIGN_DECISIONS.md).

- Behaviors are stored as presence rows (`consumer_attributes`) in PostgreSQL and loaded into a boolean matrix in memory for analytics. At 25,000 x 110 this is under 3 MB, so vectorized math is fast.
- Widget layouts are rows in `widget_configs`, so pages render from configuration.
- Consumers can be in several segments; overlap is computed from consumer IDs.
- Auth uses signed JWTs (HS256, `JWT_SECRET`) with bcrypt-hashed demo passwords. The frontend keeps the token in local storage and clears it on any 401.

## Deployment (Phase 6)

| Piece | Target | Notes |
|---|---|---|
| Frontend | Vercel | `NEXT_PUBLIC_API_BASE_URL` points at the API |
| API | Render web service | Runs migrations and seed on first deploy |
| Database | Render PostgreSQL or Neon | Free tier |
| Secrets | Platform environment variables | Never in git |
