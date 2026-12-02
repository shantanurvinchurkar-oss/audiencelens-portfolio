import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { indexBand, INDEX_OVER, INDEX_UNDER } from "@/lib/format";
import { cn } from "@/lib/utils";

const STYLES = {
  over: { cls: "bg-index-over-soft text-index-over", Icon: ArrowUpRight, label: "Over-indexes" },
  under: { cls: "bg-index-under-soft text-index-under", Icon: ArrowDownRight, label: "Under-indexes" },
  neutral: { cls: "bg-index-neutral-soft text-muted-foreground", Icon: Minus, label: "Near average" },
  unknown: { cls: "bg-muted text-muted-foreground", Icon: Minus, label: "Not enough data" },
} as const;

/**
 * An index score with its discovery band.
 * Index = (segment rate / reference rate) x 100. Over >= 130, under < 80.
 */
export function IndexBadge({ value, className }: { value: number | null | undefined; className?: string }) {
  const band = indexBand(value);
  const { cls, Icon, label } = STYLES[band];
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-semibold",
        cls,
        className,
      )}
      title={`${label} (over-index ≥ ${INDEX_OVER}, under-index < ${INDEX_UNDER})`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {band === "unknown" ? "n/a" : Math.round(value as number)}
      <span className="sr-only"> index, {label}</span>
    </span>
  );
}
