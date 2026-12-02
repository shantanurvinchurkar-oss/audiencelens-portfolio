"use client";

import { Layers3 } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { BackendError } from "@/components/backend-error";
import { EmptyState } from "@/components/empty-state";
import { SaveViewButton } from "@/components/library/saved-views-view";
import { defaultViewName } from "@/lib/library";
import { CompareReportsTab } from "@/components/report/compare-reports-tab";
import { CompareTab } from "@/components/report/compare-tab";
import { OverviewTab } from "@/components/report/overview-tab";
import { PersonaTab } from "@/components/report/persona-tab";
import { ReportHeader } from "@/components/report/report-header";
import { ApiError } from "@/lib/api";
import { useReport } from "@/lib/queries";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "persona", label: "Persona" },
  { key: "compare", label: "Compare" },
  { key: "compare-reports", label: "Compare Across Reports" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function ReportPageInner() {
  const { slug } = useParams<{ slug: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const report = useReport(slug);

  const tab = (TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview") as TabKey;
  const segment = params.get("segment") ?? "total";

  const go = (next: Record<string, string | null>, push = true) => {
    const p = new URLSearchParams(params.toString());
    Object.entries(next).forEach(([k, v]) => (v === null ? p.delete(k) : p.set(k, v)));
    const url = `${pathname}?${p.toString()}`;
    if (push) router.push(url, { scroll: false });
    else router.replace(url, { scroll: false });
  };

  if (report.error instanceof ApiError && report.error.status === 404) {
    return (
      <EmptyState
        icon={Layers3}
        title="Report not found"
        description="This link doesn't match any report. It may have been removed."
        action={
          <Link href="/reports" className="text-primary text-sm font-medium underline-offset-4 hover:underline">
            Back to reports
          </Link>
        }
      />
    );
  }
  if (report.isError) return <BackendError onRetry={() => report.refetch()} />;

  return (
    <div className="space-y-6">
      <ReportHeader
        report={report.data}
        actions={
          report.data && (
            <SaveViewButton
              defaultName={defaultViewName(
                report.data.name,
                tab,
                tab === "persona"
                  ? segment === "total"
                    ? "All segments"
                    : (report.data.segments.find((x) => x.key === segment)?.name ?? null)
                  : null,
              )}
            />
          )
        }
      />
      <nav aria-label="Report views" className="relative flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => go({ tab: t.key })}
            aria-current={tab === t.key ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <OverviewTab slug={slug} onSelectSegment={(key) => go({ tab: "persona", segment: key })} />
      )}
      {tab === "persona" && report.data && (
        <PersonaTab report={report.data} segment={segment} onSegmentChange={(key) => go({ segment: key }, false)} />
      )}
      {tab === "compare" && report.data && (
        <CompareTab
          report={report.data}
          columns={params.get("cols")?.split(",") ?? null}
          onColumnsChange={(keys) => go({ cols: keys.join(",") }, false)}
        />
      )}
      {tab === "compare-reports" && report.data && (
        <CompareReportsTab
          report={report.data}
          others={params.get("with")?.split(",") ?? null}
          onOthersChange={(slugs) => go({ with: slugs.join(",") }, false)}
        />
      )}
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense>
      <ReportPageInner />
    </Suspense>
  );
}
