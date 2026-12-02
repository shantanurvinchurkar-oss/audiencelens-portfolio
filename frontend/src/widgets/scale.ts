/** Diverging index color: blue above 100, red below, gray near 100. Never the only cue. */
export function indexFill(index: number | null | undefined, lowSample = false): { bg: string; fg: string } {
  if (index === null || index === undefined || !Number.isFinite(index) || lowSample) {
    return { bg: "var(--muted)", fg: "var(--muted-foreground)" };
  }
  const over = index >= 100;
  const t = over ? Math.min((index - 100) / 120, 1) : Math.min((100 - index) / 60, 1);
  const pct = Math.round(8 + t * 82);
  const base = over ? "var(--index-over-fill)" : "var(--index-under-fill)";
  return {
    bg: `color-mix(in oklab, ${base} ${pct}%, var(--card))`,
    // Fill hues are chosen per theme so normal text passes WCAG AA contrast at every level.
    fg: "var(--foreground)",
  };
}
