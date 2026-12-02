"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPost } from "@/lib/api";

export type BrandRow = {
  key: string;
  name: string;
  category: string;
  price_tier: string;
  description: string;
  behavior: string;
  buyers: number;
  penetration: number | null;
  bdi: Record<string, number | null>;
};
export type BrandsPayload = {
  segments: { key: string; name: string; color: string }[];
  brands: BrandRow[];
  min_support: number;
};
export type SavedView = { id: number; name: string; path: string; created_at: string };

export const useBrands = () =>
  useQuery({ queryKey: ["brands"], queryFn: () => apiGet<BrandsPayload>("/api/v1/brands"), staleTime: 5 * 60_000 });

export const useSavedViews = () =>
  useQuery({ queryKey: ["saved-views"], queryFn: () => apiGet<SavedView[]>("/api/v1/saved-views") });

export function useSavedViewActions() {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: ["saved-views"] });
  return {
    save: useMutation({
      mutationFn: (body: { name: string; path: string }) => apiPost<SavedView>("/api/v1/saved-views", body),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: number) => apiDelete(`/api/v1/saved-views/${id}`), onSuccess: refresh }),
  };
}

/** Sort brands by one segment's BDI (highest first, missing last), or by name. */
export function sortBrands(rows: BrandRow[], by: string | null): BrandRow[] {
  if (!by) return rows;
  return [...rows].sort((a, b) => (b.bdi[by] ?? -Infinity) - (a.bdi[by] ?? -Infinity));
}

/** Default name for a saved view from the report name, tab, and segment. */
export function defaultViewName(reportName: string, tab: string, segmentName: string | null): string {
  const tabLabel = {
    overview: "Overview",
    persona: "Persona",
    compare: "Compare",
    "compare-reports": "Across reports",
  }[tab];
  return [reportName, tabLabel ?? tab, segmentName].filter(Boolean).join(" · ");
}
