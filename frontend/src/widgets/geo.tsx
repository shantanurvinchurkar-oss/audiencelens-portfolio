"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatExact, formatPercent } from "@/lib/format";
import { IndexLegend } from "@/widgets/heatmap";
import { indexFill } from "@/widgets/scale";
import type { DimensionBlock, WidgetProps } from "@/widgets/types";

/** Tile grid: every state the same size, so small states stay readable. [col, row] */
const TILES: Record<string, [number, number]> = {
  AK: [0, 0],
  ME: [11, 0],
  VT: [10, 1],
  NH: [11, 1],
  WA: [1, 2],
  ID: [2, 2],
  MT: [3, 2],
  ND: [4, 2],
  MN: [5, 2],
  IL: [6, 2],
  WI: [7, 2],
  MI: [8, 2],
  NY: [9, 2],
  RI: [10, 2],
  MA: [11, 2],
  OR: [1, 3],
  NV: [2, 3],
  WY: [3, 3],
  SD: [4, 3],
  IA: [5, 3],
  IN: [6, 3],
  OH: [7, 3],
  PA: [8, 3],
  NJ: [9, 3],
  CT: [10, 3],
  CA: [1, 4],
  UT: [2, 4],
  CO: [3, 4],
  NE: [4, 4],
  MO: [5, 4],
  KY: [6, 4],
  WV: [7, 4],
  VA: [8, 4],
  MD: [9, 4],
  DE: [10, 4],
  AZ: [2, 5],
  NM: [3, 5],
  KS: [4, 5],
  AR: [5, 5],
  TN: [6, 5],
  NC: [7, 5],
  SC: [8, 5],
  DC: [9, 5],
  OK: [4, 6],
  LA: [5, 6],
  MS: [6, 6],
  AL: [7, 6],
  GA: [8, 6],
  HI: [0, 7],
  TX: [4, 7],
  FL: [9, 7],
};
const MIN_COUNT = 50; // smaller state samples are too noisy to color

export function GeoWidget({ data }: WidgetProps<DimensionBlock>) {
  const byState = new Map(data.rows.map((r) => [r.category, r]));
  return (
    <div>
      <div className="grid grid-cols-12 gap-1" role="list" aria-label="Index by state">
        {Object.entries(TILES).map(([st, [c, r]]) => {
          const row = byState.get(st);
          const low = !row || row.count < MIN_COUNT;
          const { bg, fg } = indexFill(row?.index, low);
          return (
            <Tooltip key={st}>
              <TooltipTrigger asChild>
                <span
                  role="listitem"
                  tabIndex={0}
                  aria-label={`${st}: ${low ? "too few consumers" : `index ${Math.round(row!.index ?? 0)}`}`}
                  className="tabular flex aspect-square items-center justify-center rounded-sm text-[10px] font-semibold sm:text-xs"
                  style={{ gridColumn: c + 1, gridRow: r + 1, background: bg, color: fg }}
                >
                  {st}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">{st}</p>
                {row ? (
                  <>
                    <p>
                      {formatExact(row.count)} consumers · {formatPercent(row.share)} of audience
                    </p>
                    <p>All consumers: {formatPercent(row.reference_share)}</p>
                    <p>{low ? "Fewer than 50 consumers: index not shown" : `Index ${Math.round(row.index ?? 0)}`}</p>
                  </>
                ) : (
                  <p>No consumers</p>
                )}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      <IndexLegend />
    </div>
  );
}
