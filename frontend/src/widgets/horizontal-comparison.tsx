"use client";

import { useState } from "react";

import { IndexBadge } from "@/components/index-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatExact, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toMeasureRows } from "@/widgets/data";
import type { WidgetProps } from "@/widgets/types";

type Sort = "index" | "value";

/** Audience vs. reference population per row, with the index alongside. */
export function HorizontalComparisonWidget({ widget, data }: WidgetProps) {
  const [sort, setSort] = useState<Sort>("index");
  const rows = toMeasureRows(data)
    .slice()
    .sort((a, b) => (sort === "index" ? (b.index ?? -1) - (a.index ?? -1) : (b.value ?? 0) - (a.value ?? 0)))
    .slice(0, widget.config.limit ?? 12);
  const max = Math.max(0.0001, ...rows.flatMap((r) => [r.value ?? 0, r.reference ?? 0]));

  return (
    <div>
      <div className="text-muted-foreground mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="bg-primary h-2 w-3 rounded-sm" /> Audience
          </span>
          <span className="flex items-center gap-1.5">
            <span className="bg-index-neutral/50 h-2 w-3 rounded-sm" /> All consumers
          </span>
        </span>
        <span className="flex items-center gap-1" role="group" aria-label="Sort rows">
          Sort:
          {(["index", "value"] as Sort[]).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sort === s}
              onClick={() => setSort(s)}
              className={cn(
                "rounded px-1.5 py-0.5",
                sort === s ? "bg-accent text-accent-foreground font-medium" : "hover:text-foreground",
              )}
            >
              {s === "index" ? "Index" : "Share"}
            </button>
          ))}
        </span>
      </div>
      <ul className="space-y-2.5">
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="truncate text-sm" title={r.label}>
                  {r.label}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">{r.label}</p>
                <p>
                  Audience {formatPercent(r.value)} ({formatExact(r.count)} consumers) vs. all consumers{" "}
                  {formatPercent(r.reference)}
                </p>
                <p>Index {r.index === null ? "n/a" : Math.round(r.index)} (100 = same as all consumers)</p>
              </TooltipContent>
            </Tooltip>
            <IndexBadge value={r.index} className="row-span-2 self-center" />
            <span className="flex flex-col gap-0.5" aria-hidden="true">
              <span className="flex items-center gap-2">
                <span className="bg-primary h-2 rounded-sm" style={{ width: `${((r.value ?? 0) / max) * 100}%` }} />
                <span className="tabular text-muted-foreground text-[11px]">{formatPercent(r.value, 0)}</span>
              </span>
              <span
                className="bg-index-neutral/40 h-1 rounded-sm"
                style={{ width: `${((r.reference ?? 0) / max) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
