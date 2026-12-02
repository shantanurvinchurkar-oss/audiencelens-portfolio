"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatExact, formatPercent } from "@/lib/format";
import { toMeasureRows } from "@/widgets/data";
import type { MeasureRow, WidgetProps } from "@/widgets/types";

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: MeasureRow }[] }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{r.label}</p>
      <p>
        Audience: <span className="tabular font-medium">{formatPercent(r.value)}</span> ({formatExact(r.count)})
      </p>
      <p>
        All consumers: <span className="tabular">{formatPercent(r.reference)}</span>
      </p>
      <p>Index: {r.index === null ? "n/a" : Math.round(r.index)}</p>
    </div>
  );
}

export function BarWidget({ widget, data }: WidgetProps) {
  const rows = toMeasureRows(data).slice(0, widget.config.limit ?? 12);
  const horizontal = widget.config.orientation === "horizontal";
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const height = horizontal ? Math.max(180, rows.length * 34 + 40) : 240;

  return (
    <div style={{ height }} className="tabular text-xs">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={{ top: 4, right: 12, bottom: 4, left: horizontal ? 4 : -12 }}
          barGap={2}
          barCategoryGap={horizontal ? 6 : "22%"}
        >
          <CartesianGrid stroke="var(--chart-grid)" vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <XAxis
                type="number"
                tickFormatter={pct}
                stroke="var(--chart-axis)"
                tick={{ fill: "var(--muted-foreground)" }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={190}
                stroke="var(--chart-axis)"
                tick={{ fill: "var(--foreground)", fontSize: 11 }}
                interval={0}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey="label"
                stroke="var(--chart-axis)"
                tick={{ fill: "var(--foreground)", fontSize: 11 }}
                interval={0}
              />
              <YAxis tickFormatter={pct} stroke="var(--chart-axis)" tick={{ fill: "var(--muted-foreground)" }} />
            </>
          )}
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
          <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11, color: "var(--muted-foreground)" }} />
          <Bar
            dataKey="value"
            isAnimationActive={false}
            name="Audience"
            fill="var(--primary)"
            radius={horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]}
          />
          <Bar
            dataKey="reference"
            name="All consumers"
            isAnimationActive={false}
            fill="var(--index-neutral)"
            fillOpacity={0.45}
            radius={horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
