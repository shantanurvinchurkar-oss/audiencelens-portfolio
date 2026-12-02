"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api";
import type { ReportListItem } from "@/lib/queries";
import type { WidgetConfig } from "@/widgets/types";

/** Phase 5 workflows: widget editing, publishing, versions, sharing, activation. */

export type Span = NonNullable<WidgetConfig["config"]["span"]>;
export const SPAN_OPTIONS: { value: Span; label: string }[] = [
  { value: "quarter", label: "Quarter" },
  { value: "third", label: "Third" },
  { value: "half", label: "Half" },
  { value: "two_thirds", label: "Two thirds" },
  { value: "full", label: "Full" },
];

export type LibraryWidget = Pick<WidgetConfig, "widget_key" | "widget_type" | "title" | "description" | "section">;
export type Version = {
  version: number;
  change_summary: string;
  published_by: string | null;
  published_at: string;
  widget_count: number;
};
export type ShareInfo = { path: string; published_version: number | null; status: string; note: string };

/** New order after moving one widget up or down among the widgets of its own section. */
export function moveWithinSection(all: WidgetConfig[], id: number, dir: -1 | 1): number[] | null {
  const ids = all.map((w) => w.id);
  const i = ids.indexOf(id);
  if (i < 0) return null;
  const section = all[i].section;
  let j = i + dir;
  while (j >= 0 && j < all.length && all[j].section !== section) j += dir;
  if (j < 0 || j >= all.length) return null;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function useWidgetEditor(slug: string, tab: "overview" | "persona") {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["widgets", slug, tab] });
    void qc.invalidateQueries({ queryKey: ["report", slug] });
    void qc.invalidateQueries({ queryKey: ["reports"] });
  };
  const base = `/api/v1/reports/${slug}/widgets`;
  return {
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: number; title?: string; span?: Span }) =>
        apiPatch<WidgetConfig>(`${base}/${id}`, body),
      onSettled: refresh,
    }),
    remove: useMutation({ mutationFn: (id: number) => apiDelete(`${base}/${id}`), onSettled: refresh }),
    reorder: useMutation({
      mutationFn: (ids: number[]) => apiPut(`${base}/order`, { tab, ids }),
      onMutate: (ids) => {
        // Optimistic: reorder the cached list right away so moves feel instant.
        qc.setQueryData<WidgetConfig[]>(["widgets", slug, tab], (old) =>
          old ? ids.map((id) => old.find((w) => w.id === id)!).filter(Boolean) : old,
        );
      },
      onSettled: refresh,
    }),
    add: useMutation({
      mutationFn: (body: { widget_key: string; section?: string }) => apiPost<WidgetConfig>(base, { tab, ...body }),
      onSettled: refresh,
    }),
  };
}

export const useWidgetLibrary = (slug: string, tab: string, enabled: boolean) =>
  useQuery({
    queryKey: ["widget-library", slug, tab],
    queryFn: () => apiGet<LibraryWidget[]>(`/api/v1/reports/${slug}/widget-library?tab=${tab}`),
    enabled,
    staleTime: Infinity,
  });

export const useVersions = (slug: string, enabled = true) =>
  useQuery({
    queryKey: ["versions", slug],
    queryFn: () => apiGet<Version[]>(`/api/v1/reports/${slug}/versions`),
    enabled,
  });

export function usePublishing(slug: string) {
  const qc = useQueryClient();
  const refresh = () => {
    for (const key of [["report", slug], ["reports"], ["versions", slug], ["widgets", slug]])
      void qc.invalidateQueries({ queryKey: key });
  };
  return {
    publish: useMutation({
      mutationFn: (change_summary: string) =>
        apiPost<ReportListItem>(`/api/v1/reports/${slug}/publish`, { change_summary }),
      onSuccess: refresh,
    }),
    discard: useMutation({
      mutationFn: () => apiPost<ReportListItem>(`/api/v1/reports/${slug}/discard-draft`, {}),
      onSuccess: refresh,
    }),
  };
}

export const shareReport = (slug: string) => apiPost<ShareInfo>(`/api/v1/reports/${slug}/share`, {});

// ------------------------------------------------------------------------------ activation

export type Integration = {
  key: string;
  name: string;
  channel: string;
  enabled: boolean;
  last_export_at: string | null;
  simulated: true;
};
export type ActivationStatus = "queued" | "processing" | "delivered";
export type Activation = {
  id: number;
  integration: string;
  integration_name: string;
  report: string;
  report_name: string;
  segment: string;
  segment_name: string;
  audience_size: number;
  matched: number;
  match_rate: number | null;
  status: ActivationStatus;
  created_by: string | null;
  created_at: string;
};
export type AuditEntry = {
  id: number;
  at: string;
  user: string | null;
  role: string | null;
  action: string;
  integration: string | null;
  target: string;
  result: string;
  details: string;
};

export const useIntegrations = () =>
  useQuery({ queryKey: ["integrations"], queryFn: () => apiGet<Integration[]>("/api/v1/integrations") });

export const useActivations = () =>
  useQuery({
    queryKey: ["activations"],
    queryFn: () => apiGet<Activation[]>("/api/v1/activations"),
    // Poll while any send is still in progress so its status visibly advances.
    refetchInterval: (q) => (q.state.data?.some((a) => a.status !== "delivered") ? 2000 : false),
  });

export const useAuditLog = (enabled: boolean) =>
  useQuery({
    queryKey: ["audit-log"],
    queryFn: () => apiGet<AuditEntry[]>("/api/v1/audit-log?limit=50"),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });

export function useActivationActions() {
  const qc = useQueryClient();
  const refresh = () => {
    for (const key of [["integrations"], ["activations"], ["audit-log"]]) void qc.invalidateQueries({ queryKey: key });
  };
  return {
    toggle: useMutation({
      mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
        apiPatch<Integration>(`/api/v1/integrations/${key}`, { enabled }),
      onSettled: refresh,
    }),
    send: useMutation({
      mutationFn: (body: { integration: string; report: string; segment: string }) =>
        apiPost<Activation>("/api/v1/activations", body),
      onSettled: refresh,
    }),
  };
}
