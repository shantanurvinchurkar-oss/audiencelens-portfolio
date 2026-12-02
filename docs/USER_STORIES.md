# User Stories

Stories are grouped by epic. IDs link to [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md), which holds the full Given/When/Then criteria. Priority: MoSCoW. Status reflects what is implemented **and tested**.

| ID | Epic | Story | Priority | Phase | Status |
|---|---|---|---|---|---|
| US-01 | Data | As a reviewer, I want a reproducible synthetic dataset so that results are the same every time I run the app. | Must | 1 | Done |
| US-02 | Data | As a consultant, I want segments to differ in meaningful ways so that insights are believable. | Must | 1 | Done |
| US-03 | Shell | As any user, I want a sidebar and top bar so that I can move between areas quickly. | Must | 1 | Done (layout) |
| US-04 | Shell | As any user, I want light and dark mode so that I can work comfortably. | Must | 1 | Done |
| US-05 | Shell | As any user, I want audience sizes rounded with the exact value on hover so that numbers are readable and precise. | Must | 1 | Done |
| US-06 | Reports | As any user, I want to see each report's status, size, segment count, ID, and last update so that I know what I am looking at. | Must | 1-2 | Done |
| US-10 | Overview | As a brand manager, I want an executive summary of an audience so that I can brief leadership in minutes. | Must | 2 | Done (rule-based summary; AI summary in Phase 4) |
| US-11 | Overview | As a brand manager, I want to click a segment card to open its persona so that I can dig deeper. | Must | 2 | Done |
| US-12 | Persona | As a consultant, I want to switch between total audience and a segment and see every widget update so that I can explore quickly. | Must | 2 | Done |
| US-13 | Analytics | As a consultant, I want index scores with clear thresholds so that I can spot over- and under-indexing behaviors. | Must | 2 | Done |
| US-14 | Analytics | As a consultant, I want every metric to show its definition and denominator so that I can defend it. | Must | 2 | Done |
| US-20 | Compare | As a consultant, I want to compare up to nine segments side by side so that I can see how they differ. | Must | 3 | Done |
| US-21 | Compare | As a consultant, I want a highest-divergence panel so that the biggest differences surface automatically. | Must | 3 | Done |
| US-22 | Overlap | As a brand manager, I want to see how many consumers two segments share so that I avoid paying twice for the same people. | Should | 3 | Done |
| US-23 | Search | As any user, I want Cmd/Ctrl+K search so that I can jump to any segment, metric, or brand. | Should | 3 | Done |
| US-24 | Metrics | As a consultant, I want to define custom metrics such as BDI or lift so that I can answer brand-specific questions. | Could | 3 | Done |
| US-30 | AI | As a brand manager, I want to ask questions in plain language and get answers built on real calculations so that I can trust them. | Must | 4 | Done |
| US-31 | AI | As a reviewer without an API key, I want a mock AI mode so that I can still try the assistant. | Must | 4 | Done |
| US-40 | Roles | As a reviewer, I want to switch demo roles so that I can see each user journey. | Must | 1, 2, 5 | Done |
| US-41 | Publishing | As a consultant, I want to edit a published report as a draft and republish later so that viewers never see half-finished work. | Should | 5 | Done |
| US-42 | Widgets | As a consultant, I want to add, remove, reorder, and configure widgets so that each report fits its audience. | Should | 5 | Done (layout: add, remove, reorder, resize, rename) |
| US-43 | Export | As a brand manager, I want to export a report to PowerPoint, Excel, or CSV so that I can share it offline. | Should | 5 | Done |
| US-44 | Activation | As an activation operator, I want to send a segment to a simulated channel and see its status and history so that I know it worked. | Could | 5 | Done (simulated) |
