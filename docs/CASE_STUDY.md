# Case Study: AudienceLens

*A product management portfolio project. Everything here is synthetic: no real users, customers, or results are claimed.*

## The problem

Marketing teams buy audience data to answer a few recurring questions: who are our best customers, how do segments differ, which channels reach them, and how much do our audiences overlap? In many tools the answer arrives as a static deck or a spreadsheet that needs manual pivoting for every follow-up. AI assistants promise faster answers, but a plausible number that is wrong is worse than no answer in a media plan.

I set out to design and build a working product that answers those questions quickly **and** makes every number traceable.

## Who it is for

Four roles, each with a different job (see [USER_PERSONAS.md](USER_PERSONAS.md)):

- **Brand Viewer:** reads insights, asks questions, exports.
- **Analytics Consultant:** builds and publishes reports.
- **Activation Operator:** sends approved segments to marketing channels.
- **Administrator:** everything.

These personas are hypotheses drawn from common industry roles, not from interviews.

## What I built

A full-stack app (Next.js, FastAPI, PostgreSQL) on a seeded, reproducible synthetic population of 25,000 consumers, 8 segments, 110 behaviors, and 22 fictional brands. It was built in six phases, each ending in something demoable and tested:

1. Foundation: data generator, schema, app shell, design system.
2. Core analytics: metric engine and config-driven widgets for Overview and Persona.
3. Advanced analytics: 9-way compare, cross-report compare, overlap, search, custom metrics.
4. Grounded AI assistant with a free mock mode.
5. Enterprise workflows: roles, edit mode, publish and versions, exports, simulated activation.
6. Portfolio readiness: accessibility, security, performance, deployment.

## Key product decisions

| Decision | Why | Trade-off |
|---|---|---|
| **The model never calculates.** The backend computes metrics, gives the model only those, and removes any statement with a number it can't match. ([DD-19](DESIGN_DECISIONS.md)) | Trust is the product. A check after generation guarantees what a prompt can only request. | Some valid phrasings get rejected; the panel shows how many statements were removed. |
| **Facts and recommendations are labeled separately**, in the app and in exports. | Readers need to know what is measured and what is suggested. | Answers are more structured than a chat reply. |
| **A free mock mode runs the same pipeline.** ([DD-20](DESIGN_DECISIONS.md)) | Reviewers without an API key see the real flow; tests cover the same path. | Mock answers are template-like. |
| **Index as the common language** (100 = average, 130+ over, under 80 under), with minimum sample sizes. | One concept explains every view; small samples don't produce headline findings. | Simpler than significance testing; documented as such ([DD-16](DESIGN_DECISIONS.md)). |
| **Layouts are data.** Widgets come from saved configuration, edited in Edit mode, frozen into versions on publish. ([DD-23](DESIGN_DECISIONS.md)) | Viewers never see half-finished work; share links stay stable. | More moving parts than hard-coded pages. |
| **Hide what a role can't do, enforce it on the server.** ([DD-24](DESIGN_DECISIONS.md)) | Clean UI; the API is the real boundary. | One permission table drives both. |
| **Prioritized with MoSCoW, not RICE.** ([DD-10](DESIGN_DECISIONS.md)) | RICE needs reach and impact estimates I would have had to invent. | Ranking rests on a stated assumption about reviewer behavior. |

## How I measured quality

- 207 automated tests (161 backend, 46 frontend), including a test that every number in every mock AI answer is grounded, a test that walks every API endpoint for authentication, and tests that exported numbers equal the engine's.
- Performance measured before claiming: segment switch p95 226 ms in the browser against a 500 ms target, on the development machine ([PERFORMANCE.md](PERFORMANCE.md)).
- Accessibility: 25 automated WCAG scans at zero violations after fixing contrast, plus keyboard and phone-width checks ([ACCESSIBILITY.md](ACCESSIBILITY.md)).
- Security self-review with dependency audits and documented accepted risks ([SECURITY_REVIEW.md](SECURITY_REVIEW.md)).

## What I would measure with real users

No usage data exists. If this shipped, I would track the metrics in [PRODUCT_METRICS.md](PRODUCT_METRICS.md), starting with insight-to-decision time (open a report to export or share), AI follow-up rate, and how often the grounding check removes statements in live Claude mode.

## What I learned

- **Writing the acceptance criteria first made AI behavior testable.** "Every number in Calculated facts appears in the supplied metrics" became a test that runs against every question type and audience.
- **Automated accessibility checks found real problems late.** Thirteen of 25 page scans failed contrast in Phase 6; a scan in Phase 1 would have been cheaper.
- **Small UX details carried the trust story:** showing "Numbers used", the count of removed statements, and a "Demo mode" badge.

## Limitations and next steps

- Live Claude mode is tested only with a simulated client; run it against the real API and measure latency, cost, and removal rate.
- Keyword routing handles seven question types; a model-based router would handle more phrasing.
- Activation is simulated; share links require sign-in.
- The live demo runs on free tiers (Vercel and Render), so the API sleeps when idle and its hosted speed has not been measured yet; see [DEPLOYMENT.md](DEPLOYMENT.md).

*Built with AI-assisted development (Claude) as a product management portfolio piece. All consumers, brands, segments, and integrations are fictional.*
