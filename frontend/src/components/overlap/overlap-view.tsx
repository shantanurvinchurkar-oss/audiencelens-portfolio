"use client";

import { ArrowLeftRight, Info } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { AudienceSize } from "@/components/audience-size";
import { BackendError } from "@/components/backend-error";
import { ColumnDot } from "@/components/compare/compare-view";
import { IndexBadge } from "@/components/index-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { colorVar } from "@/lib/colors";
import { formatCompact, formatExact, formatPercent } from "@/lib/format";
import { type OverlapMatrix, type OverlapPair, useOverlap, useOverlapPair } from "@/lib/queries";
import { cn } from "@/lib/utils";

import { vennLayout } from "./venn";

type Mode = "overlap_pct" | "share_of_row";

function heat(v: number | null) {
  const pct = Math.round(6 + Math.min(v ?? 0, 1) * 84);
  return {
    background: `color-mix(in oklab, var(--primary) ${pct}%, var(--card))`,
    color: pct > 50 ? "#fff" : "var(--foreground)",
  };
}

function Matrix({
  data,
  mode,
  selected,
  onSelect,
}: {
  data: OverlapMatrix;
  mode: Mode;
  selected: [string, string] | null;
  onSelect: (a: string, b: string) => void;
}) {
  return (
    <div className="relative overflow-x-auto">
      <table className="border-separate border-spacing-1 text-xs">
        <caption className="sr-only">
          {mode === "overlap_pct"
            ? "Overlap percentage between each pair of segments"
            : "Share of the row segment that is also in the column segment"}
        </caption>
        <thead>
          <tr>
            <td />
            {data.segments.map((s) => (
              <th
                key={s.key}
                scope="col"
                className="text-muted-foreground w-20 px-1 pb-1 text-left align-bottom font-medium"
              >
                <span className="flex items-start gap-1">
                  <ColumnDot color={s.color} className="mt-0.5" />
                  <span className="line-clamp-3 leading-tight">{s.name}</span>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.segments.map((row, i) => (
            <tr key={row.key}>
              <th scope="row" className="text-muted-foreground max-w-44 pr-2 text-left font-medium">
                <span className="flex items-center gap-1.5">
                  <ColumnDot color={row.color} />
                  <span className="truncate">{row.name}</span>
                </span>
              </th>
              {data.segments.map((col, j) => {
                const cell = data.matrix[i][j];
                const v = cell[mode];
                const diag = i === j;
                const isSel =
                  !!selected &&
                  ((selected[0] === row.key && selected[1] === col.key) ||
                    (selected[0] === col.key && selected[1] === row.key));
                return (
                  <td key={col.key} className="p-0">
                    {diag ? (
                      <span className="bg-muted text-muted-foreground flex h-11 w-20 items-center justify-center rounded">
                        —
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelect(row.key, col.key)}
                        aria-pressed={isSel}
                        aria-label={`${row.name} and ${col.name}: ${formatPercent(v, 0)}, ${formatExact(cell.shared)} shared consumers`}
                        className={cn(
                          "tabular flex h-11 w-20 flex-col items-center justify-center rounded font-semibold outline-offset-2",
                          isSel && "ring-foreground ring-2",
                        )}
                        style={heat(v)}
                      >
                        {formatPercent(v, 0)}
                        <span className="text-[10px] font-normal opacity-80">{formatCompact(cell.shared)}</span>
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Venn({ pair }: { pair: OverlapPair }) {
  const { r1, r2, d } = vennLayout(pair.size_a, pair.size_b, pair.shared, 78);
  const cx1 = 20 + r1;
  const cx2 = cx1 + d;
  const w = Math.max(cx2 + r2, cx1 + r1) + 20;
  return (
    <svg
      viewBox={`0 0 ${w} 180`}
      className="h-44 w-full max-w-md"
      role="img"
      aria-label={`${pair.a.name}: ${formatExact(pair.size_a)} consumers. ${pair.b.name}: ${formatExact(pair.size_b)}. Shared: ${formatExact(pair.shared)}.`}
    >
      <circle
        cx={cx1}
        cy={90}
        r={r1}
        fill={colorVar(pair.a.color)}
        fillOpacity={0.35}
        stroke={colorVar(pair.a.color)}
        strokeWidth={2}
      />
      <circle
        cx={cx2}
        cy={90}
        r={r2}
        fill={colorVar(pair.b.color)}
        fillOpacity={0.35}
        stroke={colorVar(pair.b.color)}
        strokeWidth={2}
      />
      {pair.shared > 0 && (
        <text
          x={(cx1 + r1 + cx2 - r2) / 2}
          y={94}
          textAnchor="middle"
          className="fill-foreground text-[13px] font-semibold"
        >
          {formatCompact(pair.shared)}
        </text>
      )}
    </svg>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="bg-muted/50 rounded-lg px-3 py-2.5">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="tabular text-lg font-semibold">{value}</div>
      {hint && <div className="text-muted-foreground text-xs">{hint}</div>}
    </div>
  );
}

function SegmentSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: OverlapMatrix["segments"];
  onChange: (v: string) => void;
}) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium">
      <span className="text-muted-foreground">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-card h-9 rounded-md border px-2 text-sm"
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function PairDetail({
  segments,
  a,
  b,
  onChange,
}: {
  segments: OverlapMatrix["segments"];
  a: string;
  b: string;
  onChange: (a: string, b: string) => void;
}) {
  const q = useOverlapPair(a, b);
  const p = q.data;
  return (
    <Card className="gap-4 p-5" role="region" aria-labelledby="pair-title">
      <h2 id="pair-title" className="text-sm font-semibold">
        Pair detail
      </h2>
      <div className="flex max-w-2xl items-end gap-2">
        <SegmentSelect id="seg-a" label="Segment A" value={a} options={segments} onChange={(v) => onChange(v, b)} />
        <Button variant="ghost" size="icon" aria-label="Swap segments" onClick={() => onChange(b, a)}>
          <ArrowLeftRight />
        </Button>
        <SegmentSelect id="seg-b" label="Segment B" value={b} options={segments} onChange={(v) => onChange(a, v)} />
      </div>
      {a === b ? (
        <p className="text-muted-foreground text-sm">Choose two different segments.</p>
      ) : q.isError ? (
        <BackendError onRetry={() => q.refetch()} />
      ) : !p ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className={cn("grid gap-6 transition-opacity lg:grid-cols-2", q.isFetching && "opacity-70")}>
          <div className="space-y-4">
            <div className="flex flex-col items-center">
              <Venn pair={p} />
              <div className="flex flex-wrap justify-center gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <ColumnDot color={p.a.color} /> {p.a.name}
                </span>
                <span className="flex items-center gap-1.5">
                  <ColumnDot color={p.b.color} /> {p.b.name}
                </span>
              </div>
              <p className="text-muted-foreground mt-1 text-xs">Circle and overlap areas are drawn to scale.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat
                label="Shared consumers"
                value={<AudienceSize value={p.shared} />}
                hint={`Overlap ${formatPercent(p.overlap_pct)}`}
              />
              <Stat
                label={`Only in ${p.a.name}`}
                value={<AudienceSize value={p.unique_a} />}
                hint={`${formatPercent(p.share_of_a)} of A is shared`}
              />
              <Stat
                label={`Only in ${p.b.name}`}
                value={<AudienceSize value={p.unique_b} />}
                hint={`${formatPercent(p.share_of_b)} of B is shared`}
              />
              <Stat label="In either (union)" value={<AudienceSize value={p.union} />} />
              <Stat
                label="Shared households"
                value={<AudienceSize value={p.households.shared_households} />}
                hint="A member in A and a member in B"
              />
            </div>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">What the shared consumers look like</h3>
            {p.shared_profile.length === 0 ? (
              <p className="text-muted-foreground text-sm">{p.shared_profile_note}</p>
            ) : (
              <ul className="divide-y text-sm">
                {p.shared_profile.map((r) => (
                  <li key={r.key} className="flex items-center gap-3 py-2">
                    <span className="flex-1">{r.label}</span>
                    <span className="text-muted-foreground tabular text-xs">{formatPercent(r.rate, 0)}</span>
                    <IndexBadge value={r.index} />
                  </li>
                ))}
              </ul>
            )}
            <p className="text-muted-foreground mt-1 text-xs">
              Highest-indexing behaviors of the shared group versus all consumers.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}

export function OverlapView() {
  const q = useOverlap();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [mode, setMode] = useState<Mode>("overlap_pct");

  if (q.isError) return <BackendError onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-96 w-full" />;
  const data = q.data;
  const keys = data.segments.map((s) => s.key);
  const a = keys.includes(params.get("a") ?? "") ? params.get("a")! : (data.pairs[0]?.a ?? keys[0]);
  const b = keys.includes(params.get("b") ?? "") ? params.get("b")! : (data.pairs[0]?.b ?? keys[1]);
  const select = (na: string, nb: string) => router.replace(`${pathname}?a=${na}&b=${nb}`, { scroll: false });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Consumers in at least one segment"
          value={<AudienceSize value={data.in_any} />}
          hint={`${formatPercent(data.in_any / data.population, 0)} of all consumers`}
        />
        <Stat
          label="In two or more segments"
          value={<AudienceSize value={data.in_multiple} />}
          hint={`${formatPercent(data.in_multiple / data.in_any, 0)} of segmented consumers`}
        />
        <Stat
          label="Most overlapping pair"
          value={formatPercent(data.pairs[0]?.overlap_pct, 0)}
          hint={
            data.pairs[0]
              ? `${data.segments.find((s) => s.key === data.pairs[0].a)?.name} and ${data.segments.find((s) => s.key === data.pairs[0].b)?.name}`
              : undefined
          }
        />
      </div>
      <div className="grid gap-5 [&>*]:min-w-0">
        <Card className="min-w-0 gap-3 p-5" role="region" aria-labelledby="matrix-title">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="matrix-title" className="mr-auto flex items-center gap-1.5 text-sm font-semibold">
              Overlap heatmap
              <Tooltip>
                <TooltipTrigger className="text-muted-foreground hover:text-foreground" aria-label="About this heatmap">
                  <Info className="size-4" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">{data.definitions[mode]}</TooltipContent>
              </Tooltip>
            </h2>
            <div role="group" aria-label="Measure" className="bg-muted flex rounded-md p-0.5 text-xs">
              {(
                [
                  ["overlap_pct", "Overlap %"],
                  ["share_of_row", "Share of row"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={mode === k}
                  onClick={() => setMode(k)}
                  className={cn(
                    "rounded px-2.5 py-1 font-medium",
                    mode === k ? "bg-card shadow-xs" : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <Matrix data={data} mode={mode} selected={[a, b]} onSelect={select} />
          <p className="text-muted-foreground text-xs">
            {mode === "overlap_pct"
              ? "Shared consumers divided by consumers in either segment. Click a cell to see the pair."
              : "Read across: the share of the row segment that is also in the column segment. Click a cell to see the pair."}
          </p>
        </Card>
        <PairDetail segments={data.segments} a={a} b={b} onChange={select} />
      </div>
    </div>
  );
}
