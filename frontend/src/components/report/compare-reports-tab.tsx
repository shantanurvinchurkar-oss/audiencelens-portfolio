"use client";

import { Blend } from "lucide-react";

import { AudienceSize } from "@/components/audience-size";
import { BackendError } from "@/components/backend-error";
import { CompareView } from "@/components/compare/compare-view";
import { AudiencePicker } from "@/components/report/compare-tab";
import { formatPercent } from "@/lib/format";
import { type ReportListItem, useCompareReports, useReports } from "@/lib/queries";

const MAX_OTHERS = 3;

export function CompareReportsTab({
  report,
  others,
  onOthersChange,
}: {
  report: ReportListItem;
  others: string[] | null;
  onOthersChange: (slugs: string[]) => void;
}) {
  const reports = useReports();
  const options = (reports.data ?? [])
    .filter((r) => r.slug !== report.slug)
    .map((r, i) => ({ key: r.slug, name: r.name, color: `series-${i + 2}` }));
  const valid = (others ?? []).filter((s) => options.some((o) => o.key === s)).slice(0, MAX_OTHERS);
  const selected = valid.length ? valid : options.slice(0, 1).map((o) => o.key);
  const q = useCompareReports(report.slug, selected);
  const cols = q.data?.columns ?? [];

  return (
    <div className="space-y-5">
      <p className="text-muted-foreground max-w-3xl text-sm">
        Each column is a report&apos;s total audience (everyone in at least one of its segments). Indexes compare each
        audience with all consumers, so columns are directly comparable.
      </p>
      {options.length > 0 && (
        <AudiencePicker
          options={options}
          selected={selected}
          onChange={onOthersChange}
          max={MAX_OTHERS}
          label={`Compare ${report.name} with`}
        />
      )}
      {q.data?.audience_overlap && q.data.audience_overlap.length > 0 && (
        <ul className="bg-card divide-y rounded-xl border text-sm" aria-label="Audience overlap between reports">
          {q.data.audience_overlap.map((o) => {
            const b = cols.find((c) => c.key === o.b);
            return (
              <li key={o.b} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5">
                <Blend className="text-muted-foreground size-4" aria-hidden="true" />
                <span>
                  <AudienceSize value={o.shared} /> consumers are in both this report and{" "}
                  <span className="font-medium">{b?.name}</span>
                </span>
                <span className="text-muted-foreground text-xs">
                  {formatPercent(o.share_of_a, 0)} of this report · {formatPercent(o.share_of_b, 0)} of the other ·
                  overlap {formatPercent(o.overlap_pct, 0)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {q.isError ? (
        <BackendError onRetry={() => q.refetch()} />
      ) : (
        <CompareView data={q.data} isLoading={q.isLoading} isFetching={q.isFetching && !q.isLoading} />
      )}
    </div>
  );
}
