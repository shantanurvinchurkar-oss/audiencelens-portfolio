"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { IndexBadge } from "@/components/index-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiDelete, apiPost, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatPercent } from "@/lib/format";
import { type CustomMetric, useCustomMetrics, useMetricTypes } from "@/lib/queries";

export function formatMetric(value: number | null, format: CustomMetric["result"]["format"]): string {
  if (value === null || value === undefined) return "n/a";
  if (format === "index") return String(Math.round(value));
  if (format === "signed_percent") return `${value >= 0 ? "+" : ""}${(value * 100).toFixed(0)}%`;
  return formatPercent(value);
}

const SHORT: Record<string, string> = {
  bdi: "BDI",
  household_penetration: "Household penetration",
  lift: "Lift",
  penetration: "Penetration",
  relative_propensity: "Relative purchase propensity",
};

/** "BDI: Peakform Athletics" from "Purchased Peakform Athletics in the last 12 months". */
export function defaultName(type: string, behaviorLabel?: string): string {
  const short = SHORT[type] ?? type;
  if (!behaviorLabel) return short;
  const brand = behaviorLabel.match(/^Purchased (.+?) in the last/)?.[1];
  return `${short}: ${brand ?? behaviorLabel}`;
}

function MetricCard({ m, canEdit, onDelete }: { m: CustomMetric; canEdit: boolean; onDelete: () => void }) {
  const r = m.result;
  return (
    <Card className="gap-2 p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{m.name}</div>
          <div className="text-muted-foreground truncate text-xs">
            {m.metric_label}
            {r.behavior ? ` · ${r.behavior.label}` : ""}
          </div>
        </div>
        {canEdit && (
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${m.name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="tabular text-2xl font-semibold">{formatMetric(r.value, r.format)}</span>
        {r.format === "index" && <IndexBadge value={r.value} />}
        <span className="text-muted-foreground text-xs">
          vs. {formatMetric(r.reference_value, r.format)} for all consumers
        </span>
      </div>
      <p className="text-muted-foreground text-xs">{r.detail}</p>
      {r.low_support && (
        <p className="text-status-warning text-xs">Fewer than 30 consumers have this behavior: treat with care.</p>
      )}
      <p className="text-muted-foreground border-t pt-2 text-xs">{r.definition}</p>
    </Card>
  );
}

function AddMetricForm({ slug, segment, onDone }: { slug: string; segment: string; onDone: () => void }) {
  const types = useMetricTypes(slug, true);
  const qc = useQueryClient();
  const [type, setType] = useState("bdi");
  const [behavior, setBehavior] = useState("");
  const [name, setName] = useState("");
  const t = types.data?.types.find((x) => x.key === type);
  const behaviors = (types.data?.behaviors ?? []).filter((b) => (t?.needs === "brand" ? b.is_brand : true));

  const create = useMutation({
    mutationFn: () =>
      apiPost<CustomMetric>(`/api/v1/reports/${slug}/custom-metrics?segment=${segment}`, {
        name:
          name.trim() ||
          `${t?.label}${behavior ? `: ${behaviors.find((b) => b.key === behavior)?.label}` : ""}`.slice(0, 80),
        metric_type: type,
        behavior: t?.needs ? behavior || null : null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["custom-metrics", slug] });
      toast.success("Metric added");
      onDone();
    },
    onError: (e) => toast.error("Could not add metric", { description: e instanceof ApiError ? e.message : undefined }),
  });

  if (!types.data) return <Skeleton className="h-40 w-full" />;
  return (
    <Card className="gap-3 p-4">
      <form
        className="grid gap-3 md:grid-cols-[1fr_1.4fr_1fr_auto] md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-medium">
          Metric type
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setBehavior("");
            }}
            className="bg-card h-9 rounded-md border px-2 text-sm font-normal"
          >
            {types.data.types.map((x) => (
              <option key={x.key} value={x.key}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          {t?.needs === "brand" ? "Brand" : "Behavior"}
          <select
            value={behavior}
            onChange={(e) => setBehavior(e.target.value)}
            disabled={!t?.needs}
            required={!!t?.needs}
            className="bg-card h-9 rounded-md border px-2 text-sm font-normal disabled:opacity-50"
          >
            <option value="">{t?.needs ? "Choose…" : "Not needed"}</option>
            {t?.needs &&
              behaviors.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Name (optional)
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="h-9 font-normal" />
        </label>
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>
            Add
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
      {t && <p className="text-muted-foreground text-xs">{t.definition}</p>}
    </Card>
  );
}

export function CustomMetrics({ slug, segment }: { slug: string; segment: string }) {
  const { can } = useAuth();
  const canEdit = can("custom_metrics");
  const q = useCustomMetrics(slug, segment);
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const del = useMutation({
    mutationFn: (id: number) => apiDelete(`/api/v1/reports/${slug}/custom-metrics/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["custom-metrics", slug] }),
    onError: () => toast.error("Could not delete metric"),
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <p className="text-muted-foreground flex-1 text-sm">
          Saved metrics recalculate for whichever audience is selected above.
          {!canEdit && " Analytics Consultants and Administrators can add metrics."}
        </p>
        {canEdit && !adding && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <Plus /> Add metric
          </Button>
        )}
      </div>
      {adding && <AddMetricForm slug={slug} segment={segment} onDone={() => setAdding(false)} />}
      {q.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : !q.data?.length ? (
        !adding && (
          <EmptyState
            icon={SlidersHorizontal}
            title="No custom metrics yet"
            description="Add household penetration, BDI, lift, behavior penetration, or relative propensity for this report."
          />
        )
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {q.data.map((m) => (
            <MetricCard key={m.id} m={m} canEdit={canEdit} onDelete={() => del.mutate(m.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
