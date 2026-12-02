import type { CompareRow } from "@/lib/queries";

export type SortKey = { by: "divergence" | "label" | "column"; column?: number; desc: boolean };
export type DisplayMode = "index" | "rate";

/** Keep rows in a section ("all" for every section) whose label contains every query word. */
export function filterRows(rows: CompareRow[], section: string, query: string): CompareRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(
    (r) =>
      (section === "all" || r.section === section) &&
      words.every((w) => r.label.toLowerCase().includes(w) || r.description.toLowerCase().includes(w)),
  );
}

/** Sort rows; missing values (n/a, low sample) always sink to the bottom. */
export function sortRows(rows: CompareRow[], sort: SortKey, mode: DisplayMode): CompareRow[] {
  const value = (r: CompareRow): number | string | null => {
    if (sort.by === "label") return r.label;
    if (sort.by === "divergence") return r.divergence;
    const c = r.cells[sort.column ?? 0];
    if (!c || c.low_support) return null;
    return mode === "index" ? c.index : c.rate;
  };
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    const cmp = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
    return sort.desc ? -cmp : cmp;
  });
}

/** Rows with the largest index gap, among behaviors at least 5% of some audience has. */
export function topDivergence(rows: CompareRow[], n = 8): CompareRow[] {
  return rows
    .filter(
      (r) =>
        r.divergence !== null &&
        r.high !== null &&
        r.low !== null &&
        r.cells.some((c) => !c.low_support && (c.rate ?? 0) >= 0.05),
    )
    .sort((a, b) => (b.divergence ?? 0) - (a.divergence ?? 0))
    .slice(0, n);
}
