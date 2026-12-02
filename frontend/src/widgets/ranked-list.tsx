import { IndexBadge } from "@/components/index-badge";
import { formatExact, formatPercent } from "@/lib/format";
import { toMeasureRows } from "@/widgets/data";
import type { WidgetProps } from "@/widgets/types";

export function RankedListWidget({ widget, data }: WidgetProps) {
  const rows = toMeasureRows(data)
    .filter((r) => r.index !== null)
    .sort((a, b) =>
      widget.widget_key.startsWith("under") ? (a.index ?? 0) - (b.index ?? 0) : (b.index ?? 0) - (a.index ?? 0),
    )
    .slice(0, widget.config.limit ?? 10);
  return (
    <ol className="divide-y">
      {rows.map((r, i) => (
        <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
          <span className="tabular text-muted-foreground w-5 shrink-0 text-xs">{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate" title={r.label}>
              {r.label}
            </span>
            <span className="tabular text-muted-foreground text-xs">
              {formatPercent(r.value)} of audience · {formatExact(r.count)} consumers · population{" "}
              {formatPercent(r.reference)}
            </span>
          </span>
          <IndexBadge value={r.index} />
        </li>
      ))}
    </ol>
  );
}
