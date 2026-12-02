"use client";

import { ArrowRight, Database, Sparkles } from "lucide-react";
import Link from "next/link";

import { AudienceSize } from "@/components/audience-size";
import { BackendError } from "@/components/backend-error";
import { KpiCard } from "@/components/kpi-card";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatExact, formatPercent } from "@/lib/format";
import { useDatasetSummary, useHealth, useReports } from "@/lib/queries";

export default function HomePage() {
  const summary = useDatasetSummary();
  const reports = useReports();
  const health = useHealth();

  if (summary.isError) return <BackendError onRetry={() => summary.refetch()} />;

  const data = summary.data;
  const maxShare = Math.max(...(data?.segments.map((s) => s.share ?? 0) ?? [0]));

  return (
    <>
      <PageHeader
        title="Welcome to AudienceLens"
        description="Understand who your consumers are, what sets each segment apart, and where to invest next."
        actions={
          health.data && (
            <Badge variant="outline" className="gap-1.5">
              <Sparkles className="size-3" />
              AI mode: {health.data.ai_mode === "mock" ? "Mock (no API key)" : "Live"}
            </Badge>
          )
        }
      />

      <section aria-label="Dataset at a glance" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Consumers"
          loading={summary.isLoading}
          value={<AudienceSize value={data?.consumers} />}
          hint="Synthetic, seeded population"
        />
        <KpiCard
          label="Households"
          loading={summary.isLoading}
          value={<AudienceSize value={data?.households} unit="households" />}
        />
        <KpiCard label="Audience segments" loading={summary.isLoading} value={data?.segments.length ?? "—"} />
        <KpiCard
          label="Tracked behaviors"
          loading={summary.isLoading}
          value={data?.attributes ?? "—"}
          hint={data ? `Including ${data.brands} fictional brands` : undefined}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Segment sizes</CardTitle>
            <CardDescription>
              Share of all consumers in each segment. Consumers can belong to more than one segment, so shares add up to
              more than 100%.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-6" />
                ))}
              </div>
            ) : (
              <ul className="space-y-3">
                {data?.segments.map((s) => (
                  <li
                    key={s.key}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[17.5rem_minmax(0,1fr)_7rem]"
                  >
                    <span className="flex items-center gap-2 truncate text-sm">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: `var(--${s.color})` }}
                        aria-hidden="true"
                      />
                      {s.name}
                    </span>
                    <span
                      className="bg-muted order-3 col-span-2 h-2.5 rounded-full sm:order-none sm:col-span-1"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${((s.share ?? 0) / (maxShare || 1)) * 100}%`,
                          background: `var(--${s.color})`,
                        }}
                      />
                    </span>
                    <span className="tabular text-right text-sm" title={`${formatExact(s.size)} consumers`}>
                      {formatPercent(s.share)} <span className="text-muted-foreground">· {formatExact(s.size)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent audience reports</CardTitle>
            <CardDescription>Fictional reports seeded for the demo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {reports.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="mb-2 h-14" />)}
            {reports.data?.map((r) => (
              <div key={r.id} className="hover:bg-muted/60 flex items-start justify-between gap-3 rounded-lg p-2">
                <div className="min-w-0">
                  <Link
                    href={`/reports/${r.slug}`}
                    className="hover:text-primary block truncate text-sm font-medium hover:underline"
                  >
                    {r.name}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {r.report_code} · {r.segment_count} segments · <AudienceSize value={r.audience_size} /> ·{" "}
                    {formatDate(r.updated_at)}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
            <Button asChild variant="link" className="mt-2 px-2">
              <Link href="/reports">
                View all reports <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <p className="text-muted-foreground mt-8 flex items-center gap-2 text-xs">
        <Database className="size-3.5" />
        Every consumer, brand, segment, and integration in AudienceLens is synthetic. No real people or companies are
        represented.
      </p>
    </>
  );
}
