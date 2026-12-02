"use client";

import { FileChartColumn } from "lucide-react";
import Link from "next/link";

import { AudienceSize } from "@/components/audience-size";
import { BackendError } from "@/components/backend-error";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { useReports } from "@/lib/queries";

export default function ReportsPage() {
  const { data, isLoading, isError, refetch } = useReports();
  if (isError) return <BackendError onRetry={() => refetch()} />;
  return (
    <>
      <PageHeader
        title="Audience Reports"
        description="Each report groups audience segments for analysis. Open a report to see its Overview and Persona views."
      />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : !data?.length ? (
        <EmptyState
          icon={FileChartColumn}
          title="No reports yet"
          description="Seed the database with make seed to load demo reports."
        />
      ) : (
        <Card className="relative overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground border-b text-left text-xs">
              <tr>
                <th className="px-4 py-3 font-medium">Report</th>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Audience size</th>
                <th className="px-4 py-3 text-right font-medium">Segments</th>
                <th className="px-4 py-3 font-medium">Last updated</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} className="hover:bg-muted/50 border-b last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/reports/${r.slug}`} className="hover:text-primary font-medium hover:underline">
                      {r.name}
                    </Link>
                    <p className="text-muted-foreground text-xs">{r.brand ? `Brand: ${r.brand}` : "Cross-category"}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{r.report_code}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="tabular px-4 py-3 text-right">
                    <AudienceSize value={r.audience_size} />
                  </td>
                  <td className="tabular px-4 py-3 text-right">{r.segment_count}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(r.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
