import { CalendarClock, Hash, Layers, Tag } from "lucide-react";

import { AudienceSize } from "@/components/audience-size";
import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import type { ReportListItem } from "@/lib/queries";

export function ReportHeader({ report, actions }: { report?: ReportListItem; actions?: React.ReactNode }) {
  if (!report) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-5 w-[32rem] max-w-full" />
      </div>
    );
  }
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{report.name}</h1>
        <StatusBadge status={report.status} />
        {actions && <div className="ml-auto">{actions}</div>}
      </div>
      <dl className="text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Audience size</dt>
          <dd className="flex items-center gap-1.5">
            <span className="text-foreground text-lg font-semibold">
              <AudienceSize value={report.audience_size} />
            </span>
            consumers
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Layers className="size-4" aria-hidden="true" />
          <dt className="sr-only">Segments</dt>
          <dd>{report.segment_count} segments</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <CalendarClock className="size-4" aria-hidden="true" />
          <dt>Updated</dt>
          <dd>{formatDate(report.updated_at)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Hash className="size-4" aria-hidden="true" />
          <dt className="sr-only">Report ID</dt>
          <dd className="font-mono text-xs">{report.report_code}</dd>
        </div>
        {report.brand && (
          <div className="flex items-center gap-1.5">
            <Tag className="size-4" aria-hidden="true" />
            <dt className="sr-only">Brand</dt>
            <dd>{report.brand}</dd>
          </div>
        )}
      </dl>
    </header>
  );
}
