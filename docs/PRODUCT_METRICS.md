# Product Metrics

> These are the metrics AudienceLens **would** track and the targets for this demo build. No usage data exists; none is claimed.

## North-star metric

**Insight-to-decision time:** median time from opening a report to exporting or sharing an insight. Hypothesis: grounded AI summaries and comparison views cut this versus manual pivoting.

## Supporting metrics

| Category | Metric | Definition | Demo target | How measured |
|---|---|---|---|---|
| Trust | Grounding accuracy | Share of numbers in AI "facts" that match supplied metrics | 100% | Automated tests (Phase 4) |
| Trust | Metric explainability coverage | Share of metric widgets with definition + denominator tooltip | 100% | Widget registry check |
| Speed | Segment switch latency | p95 API time for the Persona payload | < 500 ms | Phase 6 benchmark |
| Activation | Time to first insight | Time for a new user to reach a Persona page | < 60 s | Scripted walkthrough |
| Engagement | AI follow-up rate | Share of AI answers followed by a suggested follow-up click | Instrument only | Event log (future) |
| Output | Exports per report view | Exports / report views | Instrument only | Event log (future) |
| Quality | Automated test pass rate | Passing / total tests on main | 100% | `make test` |

## Guardrails

- AI error rate and rate-limit hits per user.
- Accessibility: zero critical axe violations.
