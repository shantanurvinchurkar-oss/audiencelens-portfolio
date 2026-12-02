"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiGet, type DatasetSummary, type Health } from "@/lib/api";
import type { ReportStatus } from "@/components/status-badge";
import type { WidgetConfig } from "@/widgets/types";

export type ReportListItem = {
  id: number;
  slug: string;
  report_code: string;
  name: string;
  description: string;
  status: ReportStatus;
  brand: string | null;
  segment_count: number;
  audience_size: number;
  published_version: number | null;
  updated_at: string;
  segments: { key: string; name: string; color: string }[];
};

export const useHealth = () => useQuery({ queryKey: ["health"], queryFn: () => apiGet<Health>("/health") });

export const useDatasetSummary = () =>
  useQuery({ queryKey: ["dataset-summary"], queryFn: () => apiGet<DatasetSummary>("/api/v1/dataset/summary") });

export const useReports = () =>
  useQuery({ queryKey: ["reports"], queryFn: () => apiGet<ReportListItem[]>("/api/v1/reports") });

export const useReport = (slug: string) =>
  useQuery({ queryKey: ["report", slug], queryFn: () => apiGet<ReportListItem>(`/api/v1/reports/${slug}`) });

export const useWidgets = (slug: string, tab: "overview" | "persona") =>
  useQuery({
    queryKey: ["widgets", slug, tab],
    queryFn: () => apiGet<WidgetConfig[]>(`/api/v1/reports/${slug}/widgets?tab=${tab}`),
  });

export const useOverview = (slug: string) =>
  useQuery({
    queryKey: ["overview", slug],
    queryFn: () => apiGet<Record<string, unknown>>(`/api/v1/reports/${slug}/overview`),
  });

export const personaQuery = (slug: string, segment: string) => ({
  queryKey: ["persona", slug, segment],
  queryFn: () => apiGet<PersonaPayload>(`/api/v1/reports/${slug}/persona?segment=${encodeURIComponent(segment)}`),
  staleTime: 5 * 60_000,
});

export const usePersona = (slug: string, segment: string) =>
  useQuery({ ...personaQuery(slug, segment), placeholderData: keepPreviousData });

export type PersonaPayload = {
  audience: { name: string; segment: string; size: number; color: string | null };
  hero: unknown[];
  sections: Record<string, { key: string; label: string; rows: unknown[] }>;
  demographics: Record<string, unknown>;
  geo: unknown;
  reference: string;
};

// ---------------------------------------------------------------- Phase 3: compare, overlap, search

export type CompareCell = {
  count: number;
  rate: number | null;
  index: number | null;
  band: string;
  low_support: boolean;
};
export type CompareRow = {
  key: string;
  label: string;
  section: string;
  kind: "behavior" | "demographic";
  description: string;
  reference_rate: number | null;
  cells: CompareCell[];
  divergence: number | null;
  spread: number | null;
  high: number | null;
  low: number | null;
};
export type CompareColumn = {
  key: string;
  name: string;
  color: string;
  size: number;
  share_of_population: number | null;
  avg_propensity: number | null;
  propensity_index: number | null;
};
export type ComparePayload = {
  columns: CompareColumn[];
  rows: CompareRow[];
  sections: { key: string; label: string }[];
  reference: string;
  definitions: Record<string, string>;
  audience_overlap?: {
    a: string;
    b: string;
    shared: number;
    overlap_pct: number | null;
    share_of_a: number | null;
    share_of_b: number | null;
  }[];
};

const qs = (key: string, values: string[]) => values.map((v) => `${key}=${encodeURIComponent(v)}`).join("&");

export const useCompare = (slug: string, segments: string[]) =>
  useQuery({
    queryKey: ["compare", slug, segments],
    queryFn: () => apiGet<ComparePayload>(`/api/v1/reports/${slug}/compare?${qs("segments", segments)}`),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    enabled: segments.length > 0,
  });

export const useCompareReports = (slug: string, others: string[]) =>
  useQuery({
    queryKey: ["compare-reports", slug, others],
    queryFn: () => apiGet<ComparePayload>(`/api/v1/reports/${slug}/compare-reports?${qs("others", others)}`),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });

export type OverlapMatrix = {
  segments: { key: string; name: string; color: string; size: number }[];
  matrix: { shared: number; overlap_pct: number | null; share_of_row: number | null }[][];
  pairs: { a: string; b: string; shared: number; overlap_pct: number | null }[];
  population: number;
  in_any: number;
  in_multiple: number;
  definitions: Record<string, string>;
};

export type OverlapPair = {
  a: { key: string; name: string; color: string };
  b: { key: string; name: string; color: string };
  size_a: number;
  size_b: number;
  shared: number;
  unique_a: number;
  unique_b: number;
  union: number;
  overlap_pct: number | null;
  share_of_a: number | null;
  share_of_b: number | null;
  households: { shared_households: number; unique_households_a: number; unique_households_b: number };
  shared_profile: {
    key: string;
    label: string;
    rate: number | null;
    reference_rate: number | null;
    index: number | null;
    count: number;
  }[];
  shared_profile_note: string | null;
};

export const useOverlap = () =>
  useQuery({ queryKey: ["overlap"], queryFn: () => apiGet<OverlapMatrix>("/api/v1/overlap"), staleTime: 5 * 60_000 });

export const useOverlapPair = (a: string | null, b: string | null) =>
  useQuery({
    queryKey: ["overlap-pair", a, b],
    queryFn: () => apiGet<OverlapPair>(`/api/v1/overlap/pair?a=${a}&b=${b}`),
    enabled: !!a && !!b && a !== b,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });

export type SearchKind = "report" | "segment" | "behavior" | "brand" | "metric" | "widget";
export type SearchResult = {
  kind: SearchKind;
  id: string;
  label: string;
  detail: string;
  href: string;
  index?: number | null;
  band?: string | null;
  color?: string;
};

export const useSearch = (
  q: string,
  segment: string | null,
  band: "over" | "under" | null,
  report: string | null,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["search", q, segment, band, report],
    queryFn: () => {
      const p = new URLSearchParams({ q });
      if (segment) p.set("segment", segment);
      if (band) p.set("band", band);
      if (report) p.set("report", report);
      return apiGet<{ results: SearchResult[] }>(`/api/v1/search?${p.toString()}`);
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

export type GlossaryEntry = { key: string; name: string; formula: string; denominator: string; notes: string };
export const useGlossary = () =>
  useQuery({ queryKey: ["glossary"], queryFn: () => apiGet<GlossaryEntry[]>("/api/v1/glossary"), staleTime: Infinity });

export type CustomMetric = {
  id: number;
  name: string;
  metric_type: string;
  metric_label: string;
  params: { behavior?: string };
  segment: string;
  result: {
    value: number | null;
    reference_value: number | null;
    format: "percent" | "index" | "signed_percent";
    definition: string;
    detail: string;
    band?: string;
    behavior?: { key: string; label: string };
    audience_size: number;
    low_support?: boolean;
  };
};
export type MetricTypes = {
  types: { key: string; label: string; needs: "behavior" | "brand" | null; definition: string }[];
  behaviors: { key: string; label: string; section: string; is_brand: boolean }[];
};

export const useCustomMetrics = (slug: string, segment: string) =>
  useQuery({
    queryKey: ["custom-metrics", slug, segment],
    queryFn: () =>
      apiGet<CustomMetric[]>(`/api/v1/reports/${slug}/custom-metrics?segment=${encodeURIComponent(segment)}`),
    placeholderData: keepPreviousData,
  });

export const useMetricTypes = (slug: string, enabled: boolean) =>
  useQuery({
    queryKey: ["metric-types", slug],
    queryFn: () => apiGet<MetricTypes>(`/api/v1/reports/${slug}/custom-metrics/types`),
    enabled,
    staleTime: Infinity,
  });
