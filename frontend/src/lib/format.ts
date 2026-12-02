/**
 * Number formatting used across AudienceLens.
 * Audience sizes are shown rounded (e.g. "25.0K") with the exact value in a tooltip.
 */

const exactFmt = new Intl.NumberFormat("en-US");

export function formatExact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return exactFmt.format(value);
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs < 1_000) return `${sign}${Math.round(abs)}`;
  const units: [number, string][] = [
    [1e3, "K"],
    [1e6, "M"],
    [1e9, "B"],
  ];
  // Pick the largest unit the value reaches, then promote if rounding would show "1000.0".
  let i = units.findLastIndex(([size]) => abs >= size);
  if (abs / units[i][0] >= 999.95 && i < units.length - 1) i += 1;
  const [size, suffix] = units[i];
  return `${sign}${(abs / size).toFixed(1)}${suffix}`;
}

export function formatPercent(share: number | null | undefined, digits = 1): string {
  if (share === null || share === undefined || Number.isNaN(share)) return "—";
  return `${(share * 100).toFixed(digits)}%`;
}

/** Index discovery thresholds from the PRD. */
export const INDEX_OVER = 130;
export const INDEX_UNDER = 80;

export type IndexBand = "over" | "under" | "neutral" | "unknown";

export function indexBand(index: number | null | undefined): IndexBand {
  if (index === null || index === undefined || !Number.isFinite(index)) return "unknown";
  // Band the whole-number index people see, so "130" is always labeled over-indexing.
  index = Math.round(index);
  if (index >= INDEX_OVER) return "over";
  if (index < INDEX_UNDER) return "under";
  return "neutral";
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}
