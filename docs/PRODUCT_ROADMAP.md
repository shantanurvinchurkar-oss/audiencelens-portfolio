# Product Roadmap

Six phases, each ending in a demoable increment. Dates are intentionally omitted: this is built iteratively alongside other work.

| Phase | Theme | Key outcomes | Exit criteria |
|---|---|---|---|
| 1 ✅ | Foundation | Repo, schema, synthetic data, shell, design system, docs | Tests pass; app shell runs against seeded data |
| 2 ✅ | Core MVP | Widget registry, metric engine, Overview, Persona, segment filtering | Four of six core questions answerable |
| 3 ✅ | Advanced analytics | Compare (9 segments), cross-report, overlap, Cmd+K search, custom metrics | All six core questions answerable |
| 4 ✅ | AI | Grounded assistant, summaries, suggested prompts, mock mode | Grounding tests pass in mock and live modes (live mode tested with a simulated client) |
| 5 ✅ | Enterprise workflows | Permissions, widget editing, draft/publish/versions, exports, simulated activation | Each role's journey works end to end |
| 6 ✅ (deploy pending) | Portfolio readiness | Performance measurement, accessibility and security review, deployment, README, case study | Public demo link; documented measurements |

## Prioritized backlog (MoSCoW)

Assumption behind the ranking: a reviewer spends 3 to 10 minutes in the app, so features proving credible analytics, grounded AI, and product judgment come first.

| # | Epic | Priority | Phase | Why |
|---|---|---|---|---|
| 1 | Synthetic dataset with documented correlations | Must | 1 | Everything depends on believable data |
| 2 | Metric engine with tests | Must | 2 | Core credibility |
| 3 | App shell, design system, dark mode | Must | 1-2 | First impression |
| 4 | Widget registry and shared data layer | Must | 2 | Avoids hardcoded pages; enables editing |
| 5 | Overview and segment cards | Must | 2 | Executive entry point |
| 6 | Persona with segment selector | Must | 2 | Deepest analytical story |
| 7 | Comparison and divergence panel | Must | 3 | Core question |
| 8 | Grounded AI with mock mode | Must | 4 | Headline capability |
| 9 | Demo login and role switcher | Must | 1-2 | Shows role journeys |
| 10 | PM documentation | Must | 1+ | Portfolio purpose |
| 11 | Overlap and cross-report | Should | 3 | Distinctive feature |
| 12 | Cmd+K search | Should | 3 | Polish |
| 13 | Draft/publish/versions | Should | 5 | Enterprise workflow |
| 14 | Permission enforcement | Should | 5 | Security credibility |
| 15 | Widget editing | Should | 5 | Builder experience |
| 16 | CSV and Excel export | Should | 5 | Common need, low effort |
| 17 | Custom metrics | Could | 3 | Complex UI |
| 18 | PowerPoint export | Could | 5 | Higher effort |
| 19 | Simulated activation and audit log | Could | 5 | Rounds out the story |
| 20 | Chord diagram | Could | 3 | Heatmap covers the need |
| 21 | Custom dataset upload | Won't (this release) | — | Large scope, privacy questions |
| 22 | Real ad platform integrations | Won't | — | Out of bounds |
