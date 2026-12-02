"use client";

import { Check } from "lucide-react";

import { BackendError } from "@/components/backend-error";
import { ColumnDot, CompareView } from "@/components/compare/compare-view";
import { type ReportListItem, useCompare } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const MAX_COMPARE = 9;

export function AudiencePicker({
  options,
  selected,
  onChange,
  max,
  label,
}: {
  options: { key: string; name: string; color: string }[];
  selected: string[];
  onChange: (keys: string[]) => void;
  max: number;
  label: string;
}) {
  const toggle = (key: string) => {
    if (selected.includes(key)) {
      if (selected.length > 1) onChange(selected.filter((k) => k !== key));
    } else if (selected.length < max) {
      onChange(options.map((o) => o.key).filter((k) => k === key || selected.includes(k)));
    }
  };
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground mr-1 text-xs font-medium">{label}</span>
      {options.map((o) => {
        const on = selected.includes(o.key);
        const disabled = (!on && selected.length >= max) || (on && selected.length === 1);
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => toggle(o.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed",
              on
                ? "bg-accent text-accent-foreground border-primary/40"
                : "bg-card text-muted-foreground hover:text-foreground",
              disabled && !on && "opacity-50",
            )}
          >
            {on ? <Check className="size-3" /> : <ColumnDot color={o.color} />}
            {o.name}
          </button>
        );
      })}
      <span className="text-muted-foreground text-xs">
        {selected.length} of {max} max
      </span>
    </div>
  );
}

export function CompareTab({
  report,
  columns,
  onColumnsChange,
}: {
  report: ReportListItem;
  columns: string[] | null;
  onColumnsChange: (keys: string[]) => void;
}) {
  const options = [{ key: "total", name: "Total audience", color: "neutral" }, ...report.segments];
  const valid = (columns ?? []).filter((k) => options.some((o) => o.key === k)).slice(0, MAX_COMPARE);
  const selected = valid.length ? valid : options.map((o) => o.key).slice(0, MAX_COMPARE);
  const q = useCompare(report.slug, selected);

  return (
    <div className="space-y-5">
      <AudiencePicker
        options={options}
        selected={selected}
        onChange={onColumnsChange}
        max={MAX_COMPARE}
        label="Compare"
      />
      {q.isError ? (
        <BackendError onRetry={() => q.refetch()} />
      ) : (
        <CompareView data={q.data} isLoading={q.isLoading} isFetching={q.isFetching && !q.isLoading} />
      )}
    </div>
  );
}
