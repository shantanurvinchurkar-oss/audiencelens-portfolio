"use client";

import { WidgetGrid } from "@/components/report/widget-grid";
import { Skeleton } from "@/components/ui/skeleton";
import { useOverview, useWidgets } from "@/lib/queries";
import { useScrollToHash } from "@/lib/use-scroll-to-hash";

export function OverviewTab({ slug, onSelectSegment }: { slug: string; onSelectSegment: (key: string) => void }) {
  const widgets = useWidgets(slug, "overview");
  const data = useOverview(slug);
  useScrollToHash(!!data.data && !!widgets.data);
  if (widgets.isLoading) return <Skeleton className="h-96" />;
  return (
    <WidgetGrid
      widgets={widgets.data ?? []}
      payload={data.data}
      isLoading={data.isLoading}
      error={data.error ?? widgets.error}
      onRetry={() => data.refetch()}
      context={{ reportSlug: slug, segment: "total", onSelectSegment }}
      tab="overview"
    />
  );
}
