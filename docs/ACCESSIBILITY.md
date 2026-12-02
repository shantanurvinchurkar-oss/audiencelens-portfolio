# Accessibility Review

Target: WCAG 2.1 AA (NFR-2). Reviewed 2026-11-30.

## Automated scan

[axe-core](https://github.com/dequelabs/axe-core) (rules tagged wcag2a, wcag2aa, wcag21aa) run with Playwright on the production build:

- 11 pages in light mode and 11 in dark mode (home, reports, report overview, persona, compare, overlap, brands, glossary, activation, settings, saved views), the sign-in page, and the Ask AI panel open with an answer in both themes: 25 scans.
- **First run:** color-contrast failures on 13 of the 25 scans (status badges, index badges, heatmap cells with white text, dark-mode under-index red).
- **Fixes:** darker status and index text colors in light mode, a lighter red in dark mode, and heatmap fill hues chosen per theme so the normal text color passes at every intensity (no more switching to white text).
- **After fixes: 0 violations on all 25 scans.**

Automated tools catch only part of WCAG; the manual checks below cover more.

## Manual checks

| Check | Result |
|---|---|
| Keyboard only: sign in, skip link first, sidebar, search (Ctrl/Cmd+K, arrows, Enter), Ask AI (opens with focus in the question box, Escape closes), dialogs, activation switches | Works |
| Visible focus on every interactive control | Yes (3 px focus ring); added to the activation switches in this review |
| Color never the only cue | Index badges have an arrow and the number; statuses have an icon and a label; activation status has an icon and text; heatmap cells show the number |
| Charts | Each chart widget has a title, a definition, and an insight sentence in text |
| Screen reader names | Icon-only buttons have labels (for example "Move Total reach up", "Remove Segments"); tables have captions or headers; switches use `role="switch"` with `aria-checked` |
| Phone width (390 px) | No sideways page scrolling on any of 10 pages; wide tables scroll inside their card. Fixed two cards that stretched past the screen and a table issue where hidden screen-reader text widened the page |
| Reduced motion | Chart animations are off |

## Known gaps

- No testing with a real screen reader (VoiceOver, NVDA) or with people who use assistive technology.
- Dense tables (Compare, Brands) are usable but long on a phone.
- Recharts SVGs are not individually navigable; the data is available in nearby text and in exports.
