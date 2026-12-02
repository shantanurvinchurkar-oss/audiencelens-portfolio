"use client";

import Link from "next/link";
import { useState } from "react";

import { IndexBadge } from "@/components/index-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { colorVar } from "@/lib/colors";
import { formatPercent } from "@/lib/format";
import { sortBrands, useBrands } from "@/lib/library";
import { cn } from "@/lib/utils";

const REPORT = "total-market-landscape";

export function BrandsView() {
  const q = useBrands();
  const [category, setCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string | null>(null);
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (!q.data) return null;
  const categories = [...new Set(q.data.brands.map((b) => b.category))];
  const rows = sortBrands(
    q.data.brands.filter((b) => !category || b.category === category),
    sortBy,
  );

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        Brand Development Index (BDI) = share of the segment that bought the brand in the last 12 months ÷ share of all
        consumers who did, × 100. Cells with fewer than {q.data.min_support} buyers show n/a. Click a column header to
        rank brands for that segment, or a cell to open that segment&apos;s persona.
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        {[null, ...categories].map((c) => (
          <button
            key={c ?? "all"}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              category === c ? "bg-primary text-primary-foreground border-primary" : "hover:bg-accent",
            )}
          >
            {c ?? "All categories"}
          </button>
        ))}
      </div>
      <div className="relative overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <caption className="sr-only">Brand Development Index by segment</caption>
          <thead className="bg-muted/60">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                <button type="button" onClick={() => setSortBy(null)} aria-pressed={sortBy === null}>
                  Brand
                </button>
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Bought (all)
              </th>
              {q.data.segments.map((s) => (
                <th key={s.key} scope="col" className="min-w-24 px-2 py-2 text-center text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setSortBy(s.key)}
                    aria-pressed={sortBy === s.key}
                    className={cn("inline-flex items-center gap-1", sortBy === s.key && "underline underline-offset-4")}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: colorVar(s.color) }} />
                    {s.name}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.key} className="border-t">
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  <span className="font-medium">{b.name}</span>
                  <span className="text-muted-foreground block text-xs">
                    {b.category} · {b.price_tier}
                  </span>
                </th>
                <td className="px-3 py-2 text-right tabular-nums">{formatPercent(b.penetration, 0)}</td>
                {q.data.segments.map((s) => (
                  <td key={s.key} className="px-2 py-2 text-center">
                    <Link
                      href={`/reports/${REPORT}?tab=persona&segment=${s.key}`}
                      aria-label={`${b.name} in ${s.name}: open persona`}
                    >
                      <IndexBadge value={b.bdi[s.key]} />
                    </Link>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
