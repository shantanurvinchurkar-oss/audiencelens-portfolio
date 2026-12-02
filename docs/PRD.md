# AudienceLens Product Requirements Document

| | |
|---|---|
| **Status** | v1.0: all six release phases built, tested, and deployed as a free-tier demo |
| **Owner** | Product (portfolio author) |
| **Last updated** | 2026-12-02 |
| **Live demo** | [audiencelens-pi.vercel.app](https://audiencelens-pi.vercel.app) |
| **Related** | [Vision](PRODUCT_VISION.md) · [Personas](USER_PERSONAS.md) · [Stories](USER_STORIES.md) · [Acceptance criteria](ACCEPTANCE_CRITERIA.md) · [Roadmap](PRODUCT_ROADMAP.md) · [Architecture](SYSTEM_ARCHITECTURE.md) |

> AudienceLens is an independent portfolio project. All consumers, brands, segments, and integrations are synthetic. Personas and prioritization rest on stated assumptions, not on customer research.

## 1. Problem statement

Marketing teams sit on rich consumer data but struggle to turn it into decisions. The questions are simple: who are our most valuable customers, what makes one segment different from another, and which channels deserve budget. The tools that answer them tend to fail in three ways:

1. **Opaque numbers.** Percentages and index scores appear without their denominator, so analysts cannot tell whether "62%" means 62% of the segment, of the brand's buyers, or of all households.
2. **Slow comparison.** Comparing segments means exporting to spreadsheets and rebuilding pivots for each question.
3. **Untrustworthy AI.** Generative assistants summarize data fluently but can invent figures, which is unacceptable when a recommendation drives media spend.

## 2. Product vision

AudienceLens turns a consumer dataset into explainable segment insights, side-by-side comparisons, and grounded AI recommendations in a few clicks. Every number can be traced to a formula and a denominator; every AI statement is labeled as either a calculated fact or a recommendation. See [PRODUCT_VISION.md](PRODUCT_VISION.md).

## 3. Goals and non-goals

### Goals

| # | Goal | How we will know (see [PRODUCT_METRICS.md](PRODUCT_METRICS.md)) |
|---|---|---|
| G1 | Answer the six core audience questions from the product brief inside the app | Each question maps to a screen and a passing acceptance test |
| G2 | Every displayed metric is calculated from data and explains its denominator | 100% of metric widgets have a definition tooltip; formulas covered by unit tests |
| G3 | AI answers cite calculated metrics and separate facts from recommendations | Grounding test suite: zero numbers in AI output that are absent from the supplied metrics |
| G4 | A reviewer can explore every role and feature in under 5 minutes, without an API key | Scripted demo walkthrough completes in mock AI mode |
| G5 | Segment switching feels instant | p95 under 500 ms, measured under documented demo conditions |

### Non-goals (this release)

- Real consumer data, real advertising platform integrations, or claims about real customers.
- Uploading custom datasets.
- Multi-tenant organizations, billing, or enterprise SSO.
- Predictive modeling beyond the synthetic purchase propensity score.

## 4. Target users

Four hypothetical personas, mapped to the four demo roles. Details and the assumptions behind them are in [USER_PERSONAS.md](USER_PERSONAS.md).

| Persona | Role in app | Primary job |
|---|---|---|
| Brand Manager | Brand Viewer | Understand the brand's best audiences and brief agencies |
| Insights Consultant | Analytics Consultant | Build, configure, and publish audience reports |
| Media Activation Specialist | Activation Operator | Push approved segments to (simulated) channels and track status |
| Platform Administrator | Administrator | Manage roles, integrations, and settings |

## 5. Functional requirements

Priority uses MoSCoW (Must, Should, Could, Won't). Rationale and assumptions are in section 13.

### 5.1 Navigation and shell

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-1 | Collapsible sidebar: Home, Audience Reports, Audience Overlap, Brands, Saved Views, Settings | Must | 1 |
| FR-2 | Top bar: global search, AI assistant, Export, Share, Edit mode, Publish/Republish, user profile | Must | 1 (layout), 3-5 (behavior) |
| FR-3 | Light and dark mode | Must | 1 |
| FR-4 | Report header: audience name, rounded size with exact tooltip, segment count, publication status, last updated, report ID | Must | 2 |
| FR-5 | Status indicators for published, draft, updated draft, and error, each with icon and label | Must | 1 |

### 5.2 Data and analytics

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-10 | Seeded synthetic dataset of at least 10,000 consumers (default 25,000) with demographics, behaviors, brand purchases, and channel preferences | Must | 1 |
| FR-11 | Eight fictional segments with meaningful, documented differences | Must | 1 |
| FR-12 | Metric engine: audience size, penetration, distribution, purchase propensity, index, household penetration, BDI, lift | Must | 2 |
| FR-13 | Overlap metrics from real consumer IDs: shared, unique, intersection, union, overlap % | Should | 3 |
| FR-14 | Missing values and zero denominators return "not available", never an error or a misleading 0 | Must | 2 |
| FR-15 | Index discovery thresholds: over-index ≥ 130, under-index < 80, reference 100 | Must | 2 |

### 5.3 Report experience

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-20 | Overview tab: KPIs, top characteristics, highest-indexing behaviors, leading channels, executive summary, segment cards | Must | 2 |
| FR-21 | Segment cards navigate to the Persona tab for that segment | Must | 2 |
| FR-22 | Persona tab: segment selector (total audience or segment), seven signal tiles, eight sections, sticky section nav with scroll highlighting | Must | 2 |
| FR-23 | Compare tab: up to nine segments, metric rows by segment columns, value + index per cell, sorting, filtering, highest-divergence panel | Must | 3 |
| FR-24 | Compare Across Reports tab and Audience Overlap page with heatmap and relationship chart | Should | 3 |
| FR-25 | On-demand custom metrics (household penetration, BDI, lift, penetration, relative propensity) for authorized roles | Could | 3 |

### 5.4 Widgets

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-30 | Widget registry: each widget has ID, title, description, visualization type, data source, metrics, segment filters, and loading, empty, error states | Must | 2 |
| FR-31 | Widget types: KPI, bar, donut, horizontal comparison, table, heatmap, geographic, narrative insight, ranked list | Must | 2-3 |
| FR-32 | Layouts persist in the database; pages render from configuration, not hardcoded markup | Must | 2 |
| FR-33 | Editors can add, remove, reorder, reconfigure, and save widgets | Should | 5 |

### 5.5 AI assistant

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-40 | Natural-language questions about the selected audience, with conversation history | Must | 4 |
| FR-41 | Grounded pipeline: backend selects and computes metrics, then supplies them to the model; the model never computes numbers | Must | 4 |
| FR-42 | Responses separate "Calculated facts" from "AI recommendations", include tables where useful, and suggest follow-ups | Must | 4 |
| FR-43 | Mock AI mode produces template answers from real metrics with no API key | Must | 4 |
| FR-44 | Per-user AI rate limit | Must | 4 |

### 5.6 Workflows

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-50 | Four roles enforced in API and UI, with a demo role switcher | Must (switcher), Should (enforcement) | 2, 5 |
| FR-51 | Report lifecycle: draft, published, updated draft, republished; version history with change summaries; stable share links | Should | 5 |
| FR-52 | Export to CSV and Excel (with metric definitions) and PowerPoint (summary, characteristics, charts, insights) with progress and result notifications | Should (CSV, Excel), Could (PPTX) | 5 |
| FR-53 | Cmd/Ctrl+K search across segments, reports, metrics, behaviors, brands, widgets with index filters and keyboard navigation | Should | 3 |
| FR-54 | Simulated activation: configure and toggle fictional integrations, export segments, view status and history, audit log | Could | 5 |

## 6. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-1 | Performance | Segment switch p95 < 500 ms on the documented demo setup (25,000 consumers, local or free-tier hosting, warm cache). Measured before claimed. |
| NFR-2 | Accessibility | WCAG 2.1 AA color contrast for text; status and series never conveyed by color alone; keyboard access to all controls |
| NFR-3 | Security | Secrets only in environment variables; `.env` never committed; JWT auth; role checks on every mutating endpoint; input validation on all endpoints |
| NFR-4 | Reliability | Every widget renders a loading, empty, and error state; API errors return structured messages |
| NFR-5 | Reproducibility | Same seed produces identical data; documented in `data/README.md` |
| NFR-6 | Quality | Automated tests for every metric formula, including edge cases; CI-ready test commands |
| NFR-7 | Responsiveness | Usable from 390 px wide (phone) up; optimized for laptop and desktop |

## 7. User journeys

1. **"Who are my best customers?"** Brand Viewer opens the Peakform report, reads the Overview KPIs and executive summary, clicks the highest-propensity segment card, and lands on its Persona page.
2. **"How do these two segments differ?"** Consultant opens Compare, picks Digital-First and Value-Conscious, sorts by divergence, and reads the top five differences.
3. **"Which channels should I prioritize?"** Brand Viewer asks the AI assistant; the answer lists channel index scores (facts) and a ranked recommendation (AI), with follow-up suggestions.
4. **Publish an update.** Consultant edits widgets in Edit mode, saves a draft, writes a change summary, and republishes; the share link is unchanged.
5. **Activate a segment.** Operator enables a simulated integration, exports a segment, and checks status and the audit log.

## 8. Role-based permissions

| Capability | Brand Viewer | Analytics Consultant | Activation Operator | Administrator |
|---|---|---|---|---|
| View reports, use search | ✓ | ✓ | ✓ | ✓ |
| Ask the AI assistant | ✓ | ✓ | ✓ | ✓ |
| Export and share | ✓ | ✓ | ✓ | ✓ |
| Create reports, edit widgets, save drafts | | ✓ | | ✓ |
| Create custom metrics | | ✓ | | ✓ |
| Publish and republish | | ✓ | | ✓ |
| Manage simulated integrations, activate segments | | | ✓ | ✓ |
| View audit log | | | ✓ | ✓ |
| Manage roles and settings | | | | ✓ |

## 9. Success metrics

Defined with targets and measurement method in [PRODUCT_METRICS.md](PRODUCT_METRICS.md). No adoption or business results are claimed; this is a demo product.

## 10. Dependencies

- Open-source stack listed in [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md).
- Optional Anthropic API key for live AI (mock mode otherwise).
- Free tiers of Vercel, Render (or equivalent), and a hosted PostgreSQL for the public demo (Phase 6).

## 11. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Scope too large for one builder | High | High | Strict phases, MVP first, each phase demoable |
| AI states numbers that are not in the data | Medium | High | Grounded pipeline, fact/recommendation labeling, automated grounding tests |
| Synthetic data looks random or implausible | Medium | Medium | Trait-driven generator with tested correlations |
| Free hosting cold starts exceed the 500 ms target | High | Medium | Measure warm and cold separately; document conditions |
| Fictional brand names collide with real ones | Low | Medium | Invented compound names; disclaimer; rename on request |
| Reviewers lack time to explore | High | Medium | Guided demo path, seeded reports, role switcher |

## 12. Assumptions

- Demo scale is 10,000 to 50,000 consumers; the in-memory analytics approach is sized for that.
- A consumer can belong to several segments (43% do at the default seed); 24% belong to none and form part of the general population only.
- One fictional organization; no tenant isolation needed.
- Personas are hypothetical and derived from the product brief, not from interviews.

## 13. Prioritization rationale

MoSCoW was chosen over RICE because there are no real reach or impact data to score; RICE numbers would be invented. Ranking assumes a reviewer spends 3 to 10 minutes in the app and reads the README first, so items that prove **credible analytics**, **grounded AI**, and **product judgment** rank highest. The full backlog is in [PRODUCT_ROADMAP.md](PRODUCT_ROADMAP.md).

## 14. Open questions

| Question | Current assumption | Owner |
|---|---|---|
| Should brand reports restrict the population to category buyers? | No; all reports use the full population as the reference | Product |
| Is a chord diagram worth its complexity next to the heatmap? | Heatmap first; chord as a Could | Product |
| Which hosted Postgres for the demo? | Resolved: Render free tier (see [DEPLOYMENT.md](DEPLOYMENT.md)) | Engineering |

## 15. Release scope

| Release | Contents |
|---|---|
| 0.1 Foundation (Phase 1) | Repo, schema, synthetic data, shell, design system, docs |
| 0.2 Core MVP (Phase 2) | Overview, Persona, widget registry, metric engine |
| 0.3 Advanced analytics (Phase 3) | Compare, cross-report, overlap, search, custom metrics |
| 0.4 AI (Phase 4) | Grounded assistant, summaries, mock mode |
| 0.5 Enterprise workflows (Phase 5) | Permissions, widget editing, publishing, exports, activation |
| 1.0 Portfolio ready (Phase 6) | Performance, accessibility, security review, deployment, README, case study |
