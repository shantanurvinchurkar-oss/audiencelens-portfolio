"use client";

import { ArrowDown, ArrowUp, Info, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { AudienceSize } from "@/components/audience-size";
import { IndexBadge } from "@/components/index-badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { colorVar } from "@/lib/colors";
import { formatPercent } from "@/lib/format";
import type { ComparePayload, CompareRow } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { indexFill } from "@/widgets/scale";

import { type DisplayMode, filterRows, type SortKey, sortRows, topDivergence } from "./logic";

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function ColumnDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2.5 shrink-0 rounded-full", className)}
      style={{ background: colorVar(color) }}
    />
  );
}

function ColumnCards({ data }: { data: ComparePayload }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(190px, 1fr))` }}>
      {data.columns.map((c) => (
        <Card key={c.key} className="gap-1.5 p-4" style={{ borderTop: `3px solid ${colorVar(c.color)}` }}>
          <div className="line-clamp-2 text-sm leading-snug font-semibold">{c.name}</div>
          <div className="text-muted-foreground text-xs">
            <AudienceSize value={c.size} /> consumers · {formatPercent(c.share_of_population, 0)} of all
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Purchase propensity {c.avg_propensity ?? "n/a"}</span>
            <IndexBadge value={c.propensity_index} />
          </div>
        </Card>
      ))}
    </div>
  );
}

function DivergencePanel({ rows, data }: { rows: CompareRow[]; data: ComparePayload }) {
  const top = topDivergence(rows);
  const max = Math.max(...top.map((r) => r.divergence ?? 0), 1);
  return (
    <Card className="gap-0" role="region" aria-labelledby="divergence-title">
      <div className="flex items-start justify-between gap-2 px-5 pt-4 pb-3">
        <div>
          <h3 id="divergence-title" className="text-sm font-semibold">
            Highest divergence
          </h3>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Where these audiences differ most, for the rows shown below.
          </p>
        </div>
        <Tooltip>
          <TooltipTrigger className="text-muted-foreground hover:text-foreground" aria-label="About divergence">
            <Info className="size-4" />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{data.definitions.divergence}</TooltipContent>
        </Tooltip>
      </div>
      {top.length === 0 ? (
        <p className="text-muted-foreground px-5 pb-5 text-sm">
          Pick at least two audiences with enough consumers to see where they differ.
        </p>
      ) : (
        <ol className="divide-y px-5 pb-2">
          {top.map((r, i) => {
            const hi = data.columns[r.high!];
            const lo = data.columns[r.low!];
            return (
              <li
                key={r.key}
                className="grid grid-cols-[1.25rem_1fr] gap-x-2 py-2.5 sm:grid-cols-[1.25rem_minmax(0,1.3fr)_minmax(0,1fr)_7rem]"
              >
                <span className="text-muted-foreground tabular pt-0.5 text-xs">{i + 1}</span>
                <span className="text-sm leading-snug">{r.label}</span>
                <span className="text-muted-foreground col-start-2 flex flex-col gap-0.5 text-xs sm:col-start-auto">
                  <span className="flex items-center gap-1.5">
                    <ColumnDot color={hi.color} />
                    <span className="truncate">{hi.name}</span>
                    <IndexBadge value={r.cells[r.high!].index} className="ml-auto" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ColumnDot color={lo.color} />
                    <span className="truncate">{lo.name}</span>
                    <IndexBadge value={r.cells[r.low!].index} className="ml-auto" />
                  </span>
                </span>
                <span className="col-start-2 flex items-center gap-2 sm:col-start-auto">
                  <span className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                    <span
                      className="bg-primary block h-full rounded-full"
                      style={{ width: `${((r.divergence ?? 0) / max) * 100}%` }}
                    />
                  </span>
                  <span
                    className="tabular w-9 text-right text-xs font-semibold"
                    title="Index points between highest and lowest"
                  >
                    {Math.round(r.divergence ?? 0)}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function SortHeader({
  label,
  active,
  desc,
  onClick,
  className,
  children,
}: {
  label: string;
  active: boolean;
  desc: boolean;
  onClick: () => void;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <th
      scope="col"
      aria-sort={active ? (desc ? "descending" : "ascending") : "none"}
      className={cn("px-3 py-2 align-bottom font-medium", className)}
    >
      <button type="button" onClick={onClick} className="hover:text-foreground inline-flex items-start gap-1 text-left">
        {children ?? label}
        {active &&
          (desc ? <ArrowDown className="mt-0.5 size-3 shrink-0" /> : <ArrowUp className="mt-0.5 size-3 shrink-0" />)}
      </button>
    </th>
  );
}

function Cell({ cell, mode }: { cell: CompareRow["cells"][number]; mode: DisplayMode }) {
  if (cell.low_support) {
    return (
      <td
        className="text-muted-foreground px-3 py-2 text-right text-xs"
        title={`Only ${cell.count} consumers: too few to compare`}
      >
        low sample
      </td>
    );
  }
  if (mode === "rate") {
    return (
      <td className="tabular px-3 py-2 text-right">
        <span className="text-sm">{formatPercent(cell.rate)}</span>{" "}
        <span className="text-muted-foreground text-xs">({cell.index === null ? "n/a" : Math.round(cell.index)})</span>
      </td>
    );
  }
  const fill = indexFill(cell.index);
  return (
    <td className="px-1.5 py-1 text-right">
      <span
        className="tabular block rounded px-2 py-1 text-sm font-medium"
        style={{ background: fill.bg, color: fill.fg }}
        title={`${formatPercent(cell.rate)} of this audience (${cell.count.toLocaleString()} consumers)`}
      >
        {cell.index === null ? "n/a" : Math.round(cell.index)}
      </span>
    </td>
  );
}

export function CompareView({
  data,
  isLoading,
  isFetching,
}: {
  data: ComparePayload | undefined;
  isLoading: boolean;
  isFetching?: boolean;
}) {
  const [section, setSection] = useState("all");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<DisplayMode>("index");
  const [sort, setSort] = useState<SortKey>({ by: "divergence", desc: true });

  const filtered = useMemo(() => (data ? filterRows(data.rows, section, query) : []), [data, section, query]);
  const sorted = useMemo(() => sortRows(filtered, sort, mode), [filtered, sort, mode]);

  if (isLoading || !data) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading comparison">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const toggle = (next: Omit<SortKey, "desc">) =>
    setSort((s) =>
      s.by === next.by && s.column === next.column ? { ...s, desc: !s.desc } : { ...next, desc: next.by !== "label" },
    );

  return (
    <div className={cn("space-y-5 transition-opacity", isFetching && "opacity-70")}>
      <ColumnCards data={data} />
      {data.columns.length > 1 && <DivergencePanel rows={filtered} data={data} />}

      <Card className="gap-0 overflow-hidden" role="region" aria-labelledby="compare-table-title">
        <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
          <h3 id="compare-table-title" className="mr-auto text-sm font-semibold">
            All metrics
          </h3>
          <div className="relative">
            <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter rows…"
              aria-label="Filter rows"
              className="h-9 w-48 pl-8"
            />
          </div>
          <div role="group" aria-label="Show" className="bg-muted flex rounded-md p-0.5 text-xs">
            {(["index", "rate"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "rounded px-2.5 py-1 font-medium",
                  mode === m ? "bg-card shadow-xs" : "text-muted-foreground",
                )}
              >
                {m === "index" ? "Index" : "% of audience"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 border-b px-5 py-3" role="group" aria-label="Section">
          <Chip active={section === "all"} onClick={() => setSection("all")}>
            All sections
          </Chip>
          {data.sections.map((s) => (
            <Chip key={s.key} active={section === s.key} onClick={() => setSection(s.key)}>
              {s.label}
            </Chip>
          ))}
        </div>
        <div className="relative max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <caption className="sr-only">
              Metrics by audience. Index compares each audience with all consumers; 100 is average.
            </caption>
            <thead className="bg-card text-muted-foreground sticky top-0 z-10 text-xs shadow-[0_1px_0_var(--border)]">
              <tr>
                <SortHeader
                  label="Metric"
                  active={sort.by === "label"}
                  desc={sort.desc}
                  onClick={() => toggle({ by: "label" })}
                  className="bg-card sticky left-0 min-w-56 text-left"
                />
                {data.columns.map((c, i) => (
                  <SortHeader
                    key={c.key}
                    label={c.name}
                    active={sort.by === "column" && sort.column === i}
                    desc={sort.desc}
                    onClick={() => toggle({ by: "column", column: i })}
                    className="max-w-36 min-w-24 text-right"
                  >
                    <span className="flex items-start gap-1.5 text-left">
                      <ColumnDot color={c.color} className="mt-1" />
                      <span className="line-clamp-2">{c.name}</span>
                    </span>
                  </SortHeader>
                ))}
                {data.columns.length > 1 && (
                  <SortHeader
                    label="Divergence"
                    active={sort.by === "divergence"}
                    desc={sort.desc}
                    onClick={() => toggle({ by: "divergence" })}
                    className="text-right"
                  />
                )}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.key} className="hover:bg-muted/40 border-b last:border-0">
                  <th scope="row" className="bg-card sticky left-0 px-3 py-2 text-left font-normal">
                    <span className="block leading-snug">{r.label}</span>
                    <span className="text-muted-foreground text-xs">
                      All consumers {formatPercent(r.reference_rate)}
                    </span>
                  </th>
                  {r.cells.map((c, i) => (
                    <Cell key={data.columns[i].key} cell={c} mode={mode} />
                  ))}
                  {data.columns.length > 1 && (
                    <td className="tabular text-muted-foreground px-3 py-2 text-right text-xs">
                      {r.divergence === null ? "n/a" : Math.round(r.divergence)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {sorted.length === 0 && (
            <p className="text-muted-foreground p-6 text-center text-sm">No rows match this filter.</p>
          )}
        </div>
        <p className="text-muted-foreground border-t px-5 py-2.5 text-xs">
          Showing {sorted.length} of {data.rows.length} rows. Index: blue 130 and over, red under 80, 100 = all
          consumers. Cells with fewer than 30 consumers show “low sample”.
        </p>
      </Card>
    </div>
  );
}
