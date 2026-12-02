"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatPercent } from "@/lib/format";
import { indexFill } from "@/widgets/scale";
import type { Heatmap, WidgetProps } from "@/widgets/types";

export function HeatmapWidget({ data, context }: WidgetProps<Heatmap>) {
  return (
    <div>
      <div className="relative -mx-5 overflow-x-auto px-5">
        <table className="w-full border-separate border-spacing-0.5 text-xs">
          <thead>
            <tr>
              <th scope="col" className="bg-card sticky left-0" />
              {data.columns.map((c) => (
                <th key={c.key} scope="col" className="text-muted-foreground h-28 min-w-14 align-bottom font-normal">
                  <span
                    className="mx-auto block max-h-28 w-4 rotate-180 text-left [writing-mode:vertical-rl]"
                    title={c.label}
                  >
                    {c.label.length > 30 ? `${c.label.slice(0, 28)}…` : c.label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="bg-card sticky left-0 pr-2 text-left font-normal whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => context.onSelectSegment?.(row.key)}
                    className="flex items-center gap-1.5 hover:underline"
                  >
                    <span className="size-2 rounded-full" style={{ background: `var(--${row.color})` }} />
                    {row.label}
                  </button>
                </th>
                {row.cells.map((cell, i) => {
                  const { bg, fg } = indexFill(cell.value);
                  return (
                    <td key={cell.key} className="p-0">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            tabIndex={0}
                            className="tabular flex h-8 items-center justify-center rounded-sm font-medium"
                            style={{ background: bg, color: fg }}
                          >
                            {cell.value === null ? "—" : Math.round(cell.value)}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="font-medium">{row.label}</p>
                          <p>{data.columns[i].label}</p>
                          <p>
                            {formatPercent(cell.rate)} of segment · index{" "}
                            {cell.value === null ? "n/a" : Math.round(cell.value)}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <IndexLegend />
    </div>
  );
}

export function IndexLegend() {
  const stops = [50, 80, 100, 130, 180, 220];
  return (
    <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-2 text-[11px]">
      <span>Index:</span>
      {stops.map((s) => {
        const { bg, fg } = indexFill(s);
        return (
          <span key={s} className="tabular rounded-sm px-1.5 py-0.5" style={{ background: bg, color: fg }}>
            {s}
          </span>
        );
      })}
      <span>Red under 80 · blue 130 and over · 100 = all consumers</span>
    </div>
  );
}
