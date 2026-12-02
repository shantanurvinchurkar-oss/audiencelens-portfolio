import type { BehaviorRow, DimensionBlock, DimensionRow, MeasureRow } from "@/widgets/types";

/** Resolve a dotted data-source path ("sections.media.rows") inside a tab payload. */
export function resolveSource(payload: unknown, path: string): unknown {
  let node: unknown = payload;
  for (const part of path.split(".")) {
    if (node && typeof node === "object" && part in (node as Record<string, unknown>)) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return node;
}

function isDimensionBlock(x: unknown): x is DimensionBlock {
  return !!x && typeof x === "object" && "rows" in x && "dimension" in x;
}

/** Normalize behavior rows or a dimension block into the rows generic charts draw. */
export function toMeasureRows(data: unknown): MeasureRow[] {
  const rows: unknown[] = isDimensionBlock(data) ? data.rows : Array.isArray(data) ? data : [];
  return rows.map((r) => {
    if (r && typeof r === "object" && "rate" in r) {
      const b = r as BehaviorRow;
      return {
        id: b.key,
        label: b.label,
        value: b.rate,
        reference: b.reference_rate,
        index: b.index,
        band: b.band,
        count: b.count,
        hint: b.description || undefined,
      };
    }
    const d = r as DimensionRow;
    return {
      id: d.label ?? d.category,
      label: d.label ?? d.category,
      value: d.share,
      reference: d.reference_share,
      index: d.index,
      band: d.band,
      count: d.count,
    };
  });
}

export function isEmptyData(data: unknown): boolean {
  if (data === undefined || data === null) return true;
  if (Array.isArray(data)) return data.length === 0;
  if (isDimensionBlock(data)) return data.rows.length === 0 || data.rows.every((r) => r.count === 0);
  return false;
}

/** One-line calculated insight for list-like widgets: the strongest over-index. */
export function topInsight(rows: MeasureRow[]): string | null {
  const best = rows.filter((r) => r.index !== null && r.count >= 30).sort((a, b) => (b.index ?? 0) - (a.index ?? 0))[0];
  if (!best || best.index === null) return null;
  if (best.index < 110) return "No strong over-indexing here: this audience looks like the population.";
  return `Strongest signal: ${best.label} (index ${Math.round(best.index)}, ${Math.round(
    (best.index - 100) * 1,
  )}% more likely than average).`;
}

export const SERIES_VARS = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);
