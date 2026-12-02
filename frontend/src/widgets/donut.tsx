"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { IndexBadge } from "@/components/index-badge";
import { formatExact, formatPercent } from "@/lib/format";
import { SERIES_VARS, toMeasureRows } from "@/widgets/data";
import type { MeasureRow, WidgetProps } from "@/widgets/types";

function DonutTooltip({ active, payload }: { active?: boolean; payload?: { payload: MeasureRow }[] }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{r.label}</p>
      <p>
        {formatPercent(r.value)} of audience ({formatExact(r.count)})
      </p>
      <p>All consumers: {formatPercent(r.reference)}</p>
    </div>
  );
}

export function DonutWidget({ data }: WidgetProps) {
  const rows = toMeasureRows(data);
  return (
    <div className="flex flex-col items-center gap-4 @md:flex-row">
      <div className="size-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {rows.map((r, i) => (
                <Cell key={r.id} fill={SERIES_VARS[i % SERIES_VARS.length]} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full space-y-1.5 text-sm">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-sm"
              style={{ background: SERIES_VARS[i % SERIES_VARS.length] }}
            />
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="tabular text-muted-foreground">{formatPercent(r.value)}</span>
            <IndexBadge value={r.index} />
          </li>
        ))}
      </ul>
    </div>
  );
}
