# Acceptance Criteria

Given/When/Then criteria for each story in [USER_STORIES.md](USER_STORIES.md). A story is "Done" only when its criteria pass in automated tests or a documented manual check.

## Phase 1 (Foundation)

### US-01 Reproducible synthetic dataset
- **Given** the generator is run twice with seed 42 and 25,000 consumers, **when** the outputs are compared, **then** consumers, memberships, and behaviors are identical. *(test_generator.py::test_same_seed_same_data)*
- **Given** two different seeds, **when** outputs are compared, **then** the behavior data differs. *(test_different_seed_different_data)*
- **Given** a request for fewer than 100 consumers, **when** the generator runs, **then** it refuses with a clear error. *(test_rejects_tiny_population)*

### US-02 Meaningful segment differences
- **Given** the default dataset, **when** each segment's signature behavior is indexed against the total population, **then** the index is at least 130. *(test_signature_behaviors_over_index, 8 cases)*
- **Given** Value-Conscious Shoppers, **when** "Shops specialty boutiques" is indexed, **then** it is below 80. *(test_contrasting_behavior_under_indexes)*
- **Given** Premium Product Enthusiasts, **when** median household income is compared with the population, **then** it is at least 1.4x higher. *(test_income_correlates_with_premium_segment)*
- **Given** each segment definition, **when** the dataset is generated, **then** the segment's share is within 0.5 points of its target prevalence. *(test_segment_prevalence_matches_definition)*

### US-03 Navigation shell
- **Given** a desktop browser, **when** the app loads, **then** the sidebar shows Home, Audience Reports, Audience Overlap, Brands, Saved Views, and Settings, with the current page highlighted. *(manual)*
- **Given** the sidebar is expanded, **when** the user clicks Collapse, **then** it shows icons only with tooltips, and the choice persists after reload. *(manual)*
- **Given** a phone-width screen, **when** the user taps the menu button, **then** the same six destinations are listed. *(manual)*

### US-04 Light and dark mode
- **Given** any page, **when** the user toggles the theme, **then** all surfaces, text, and data colors switch to their dark-mode tokens. *(manual, screenshots)*

### US-05 Rounded sizes with exact tooltip
- **Given** an audience of 25,000, **when** it is displayed, **then** it reads "25.0K" and the tooltip reads "Exactly 25,000 consumers". *(format.test.ts, manual)*
- **Given** 999,990, **when** formatted, **then** it reads "1.0M", not "1000.0K". *(format.test.ts)*

### US-06 Report list with status
- **Given** the seeded reports, **when** the list loads, **then** each shows name, report ID (AL-RPT-####), status badge with icon and label, rounded audience size, segment count, and last updated date. *(test_api_reports.py, manual)*
- **Given** a report whose segments overlap, **when** audience size is calculated, **then** it counts distinct consumers (union), not the sum of segment sizes. *(test_report_audience_is_union_not_sum)*
- **Given** an unknown report link, **when** it is requested, **then** the API returns 404. *(test_unknown_report_404)*

### US-40 Demo role switcher (switcher only)
- **Given** the profile menu, **when** the user selects a role, **then** the top bar shows the new role, a confirmation toast appears, and the choice persists after reload. *(manual)*

## Phase 2 (Core MVP)

### US-40 Demo sign-in (Phase 2 part)
- **Given** a signed-out visitor, **when** they open any app page, **then** they are sent to the sign-in page and returned to the page after signing in. *(manual)*
- **Given** no token or a tampered token, **when** a report or dataset endpoint is called, **then** the API returns 401; `/health` stays public. *(test_protected_endpoints_require_sign_in, test_tampered_token_rejected, test_health_is_public)*
- **Given** each demo role, **when** `/auth/me` is called, **then** it returns that role's capabilities (for example, only consultants and administrators can publish). *(test_capabilities_by_role)*
- **Given** a wrong password, **when** the user signs in, **then** the API returns 401 without saying which part was wrong. *(test_wrong_password_rejected)*

### US-10 Executive summary
- **Given** a report, **when** the Overview tab loads, **then** it shows audience size, segment count, average purchase propensity, and penetration, plus a summary whose numbers all come from the calculated payload. *(test_overview_kpis, test_summary_only_uses_calculated_numbers)*
- **Given** the top behavior lists, **when** they are built, **then** every behavior has at least 30 consumers and a 5% rate in the audience. *(test_top_behaviors_respect_thresholds)*

### US-11 Segment card to persona
- **Given** the Overview tab, **when** the user clicks a segment card, **then** the Persona tab opens for that segment with the segment in the URL. *(manual; cards sorted by propensity: test_overview_segment_cards_sorted_by_propensity)*

### US-12 Segment switching
- **Given** the Persona tab, **when** the user selects a different segment, **then** every widget refreshes to that segment, the previous content stays visible until the new data arrives, and p95 server latency is under 500 ms on the documented setup. *(test_persona_total_and_segment; manual; measured with `scripts/measure_latency.py`, see TEST_PLAN.md)*
- **Given** a segment that is not in the report, or a malformed segment key, **when** requested, **then** the API returns 404 or 422. *(test_segment_not_in_report, test_segment_param_validated)*

### US-13 Index thresholds
- **Given** a behavior with segment rate 30% and population rate 20%, **when** the index is calculated, **then** it is 150 and labeled over-indexing. *(test_index_matches_prd_example)*
- **Given** a population rate of 0, **when** the index is calculated, **then** it is `null` in the API and shown as "n/a", not 0 or an error. *(test_index_zero_reference_is_none, format.test.ts)*
- **Given** an index of 129.6, **when** it is displayed, **then** it reads 130 and is labeled over-indexing, so the label always matches the number shown. *(test_index_thresholds, format.test.ts)*

### US-14 Definitions and denominators
- **Given** any widget, **when** the user hovers its ⓘ icon, **then** the metric definition is shown; list rows show the audience rate, consumer count, and population rate. *(test_persona_index_definition; manual)*

### Widget registry (DD-06)
- **Given** a report tab, **when** it loads, **then** its layout comes from saved widget rows, and every widget's data source resolves in the tab payload. *(test_widget_layouts, test_every_widget_source_resolves)*
- **Given** an unknown widget type or an empty data source, **when** rendered, **then** the widget shows an error or empty state instead of breaking the page. *(widgets.test.tsx)*

## Phase 3 (Advanced analytics)

### US-20 Compare up to nine audiences
- **Given** a report, **when** the Compare tab opens, **then** it shows the total audience plus each segment (up to 9 columns) with a rate and index per cell. *(test_compare_defaults_to_total_plus_segments, test_compare_nine_columns_maximum, test_compare_cells_match_definitions)*
- **Given** nine audiences are selected, **when** the user tries to add another, **then** the control is disabled; the API refuses more than nine. *(manual; compare.MAX_COLUMNS)*
- **Given** a segment that is not in the report, **when** requested, **then** the API returns 404. *(test_compare_selection_and_limits)*
- **Given** a cell with fewer than 30 consumers, **when** shown, **then** it reads "low sample" and is left out of divergence and sorting. *(compare-view.test.tsx, phase3.test.ts)*

### US-21 Highest-divergence panel
- **Given** two or more audiences, **when** the panel is built, **then** rows are ranked by highest index minus lowest index over supported cells, and it follows the section and text filters. *(test_divergence_is_index_range_over_supported_cells, test_highest_divergence_sorted, compare-view.test.tsx)*

### US-22 Audience overlap
- **Given** two segments, **when** the pair is shown, **then** shared + unique-to-A = size of A, shared + unique-to-B = size of B, union = A + B - shared, and overlap % = shared / union, all from consumer IDs. *(test_overlap_pair_arithmetic, test_overlap_pair_matches_store)*
- **Given** the heatmap, **when** it loads, **then** it is symmetric for overlap % and the diagonal is 100%. *(test_overlap_matrix_is_symmetric)*
- **Given** the two-circle chart, **when** drawn, **then** circle and overlap areas are proportional to the counts. *(phase3.test.ts)*
- **Given** two reports, **when** compared, **then** the shared audience is reported as a count and a share of each. *(test_compare_reports)*

### US-23 Cmd/Ctrl+K search
- **Given** any page, **when** the user presses Cmd/Ctrl+K and types, **then** results are grouped by reports, segments, behaviors, brands, metrics, and widgets, and arrow keys plus Enter open one. *(test_search_finds_each_kind; manual)*
- **Given** a segment and the over-indexing filter, **when** searching, **then** only behaviors and brands with index 130 or more are listed, strongest first, linking into the current report. *(test_search_index_filter, test_search_prefers_current_report_and_sorts_by_index)*

### US-24 Custom metrics
- **Given** an Analytics Consultant, **when** they add a BDI, lift, household penetration, penetration, or relative propensity metric, **then** it is saved to the report and recalculated for the selected audience. *(test_custom_metrics_lifecycle, test_household_penetration_metric)*
- **Given** a Brand Viewer, **when** they try to add or delete a metric, **then** the API returns 403 and the UI shows no controls. *(test_custom_metrics_lifecycle; manual)*
- **Given** invalid input (unknown type, missing behavior, BDI on a non-brand behavior, duplicate), **when** submitted, **then** the API returns 422 or 409 with a clear message. *(test_custom_metric_validation, test_custom_metrics_lifecycle)*

## Phase 4

### US-30 Grounded AI
- **Given** a question about channels, **when** the assistant answers, **then** every number in the "Calculated facts" section appears in the metrics the backend supplied, and recommendations appear under a separate "AI recommendations" heading. *(test_mock_answers_are_fully_grounded for 7 question types x 3 audiences; AnswerView test)*
- **Given** a model answer containing a number the backend did not calculate, or citing an unknown metric ID, **when** it is checked, **then** that statement is removed and counted in "Number check". *(test_grounding_removes_invented_numbers_and_ids, test_claude_answer_is_grounded_and_request_is_shaped)*
- **Given** a model answer where no fact can be verified, or a refusal, connection error, or unreadable reply, **when** it is returned, **then** the user sees the built-in answer from the same metrics and a notice. *(test_claude_unverifiable_answer_falls_back_to_mock, test_claude_failures_fall_back_to_mock)*
- **Given** an off-topic question, **when** asked, **then** the assistant says what it can answer and suggests questions, without calling a model. *(test_ask_unsupported_and_validation)*
- **Given** a user over the per-minute limit, **when** they ask again, **then** the API returns 429 with a clear message. Every question is written to the audit log. *(test_ask_rate_limited, test_ask_is_audited)*

### US-31 Mock mode
- **Given** no `ANTHROPIC_API_KEY`, **when** the app runs, **then** `/api/v1/ai/status` reports `mock`, the panel shows "Demo mode: built-in answers", and every supported question still gets an answer. *(test_status_and_suggestions, test_ask_endpoint; manual)*

## Phase 5

### US-40 Roles enforced
- **Given** a Brand Viewer, **when** they call any edit, publish, activation, or audit-log endpoint, **then** the API returns 403 with the reason. *(test_brand_viewer_is_forbidden, 10 endpoints)*
- **Given** an Activation Operator or Analytics Consultant, **when** they try the other role's actions, **then** the API returns 403. *(test_operator_cannot_edit_and_consultant_cannot_activate)*
- **Given** the permission table in Settings, **when** compared with enforcement, **then** they match. *(test_roles_matrix_matches_enforcement)*
- **Given** a report that has never been published, **when** a viewer lists or opens it, **then** it is hidden (404). *(test_never_published_reports_are_hidden_from_viewers)*

### US-41 Draft and republish
- **Given** a published report, **when** a consultant edits it, **then** viewers still see the published version and the status reads "Unpublished changes". *(test_edit_publish_and_version_history; manual)*
- **Given** a republish, **when** the share link is opened, **then** it shows the new version at the same URL and version history lists the change summary. *(test_edit_publish_and_version_history, test_share_returns_the_stable_link)*
- **Given** unpublished changes, **when** the consultant discards them, **then** the layout returns to the published version. *(test_discard_draft_restores_published_layout)*

### US-42 Widget editing
- **Given** Edit mode, **when** a consultant adds, removes, reorders, resizes, or renames a widget, **then** the change is saved and audited. Invalid orders return 409 and unknown widgets 422. *(test_add_and_reorder_widgets, moveWithinSection tests)*

### US-43 Export
- **Given** any role, **when** they export CSV, **then** each behavior row matches the analytics engine's count and index. *(test_csv_export_matches_engine)*
- **Given** Excel and PowerPoint exports, **when** opened, **then** Excel has Summary, Behaviors, Demographics, and Definitions sheets, and PowerPoint has at least 6 slides with charts and a labeled AI recommendations slide. *(test_excel_and_powerpoint_exports; PowerPoint also opened in LibreOffice)*

### US-44 Simulated activation
- **Given** a destination that is off, **when** an operator sends to it, **then** the API returns 409 and logs a failure. When on, the send records audience size and simulated matches and moves from queued to processing to delivered. *(test_activation_flow, test_status_advances_with_time)*

## Phase 6: non-functional requirements

| NFR | Criterion | Result |
|---|---|---|
| NFR-1 Performance | Segment switch p95 under 500 ms (warm) | Met on the development machine: p95 226 ms in the browser. Hosted numbers not yet measured ([PERFORMANCE.md](PERFORMANCE.md)) |
| NFR-2 Accessibility | WCAG 2.1 AA contrast; color never the only cue; keyboard access | 0 axe violations on 25 scans; manual checks passed; no screen-reader user testing ([ACCESSIBILITY.md](ACCESSIBILITY.md)) |
| NFR-3 Security | Secrets in env only; role checks on mutations; validation | Met (test_every_route_requires_sign_in, role tests, [SECURITY_REVIEW.md](SECURITY_REVIEW.md)) |
| NFR-4 Reliability | Loading, empty, error states; structured errors | Met (widget frame states; test_errors_do_not_leak_internals) |
| NFR-5 Reproducibility | Same seed, same data | Met (Phase 1 tests) |
| NFR-6 Quality | Tests for every formula; CI-ready | Met (207 tests; `.github/workflows/ci.yml`) |
| NFR-7 Responsiveness | Usable from 390 px | No sideways scrolling on 10 pages at 390 px |
| Deployment | Public demo link | Not done: needs the owner's hosting accounts ([DEPLOYMENT.md](DEPLOYMENT.md)) |
