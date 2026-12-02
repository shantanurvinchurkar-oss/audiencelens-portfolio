import { AlertTriangle, CheckCircle2, CircleDashed, RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";

export type ReportStatus = "published" | "draft" | "updated_draft" | "error";

const STATUS: Record<ReportStatus, { label: string; icon: typeof CheckCircle2; className: string; hint: string }> = {
  published: {
    label: "Published",
    icon: CheckCircle2,
    className: "text-status-published border-status-published/30 bg-status-published/10",
    hint: "Viewers see this version.",
  },
  draft: {
    label: "Draft",
    icon: CircleDashed,
    className: "text-status-draft border-status-draft/30 bg-status-draft/10",
    hint: "Not yet published. Only editors can see it.",
  },
  updated_draft: {
    label: "Unpublished changes",
    icon: RefreshCw,
    className: "text-status-updated border-status-updated/30 bg-status-updated/10",
    hint: "A published version is live; newer edits wait to be republished.",
  },
  error: {
    label: "Error",
    icon: AlertTriangle,
    className: "text-status-error border-status-error/30 bg-status-error/10",
    hint: "This report could not be calculated.",
  },
};

/** Status is always shown as icon + label, never color alone. */
export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  const s = STATUS[status] ?? STATUS.error;
  const Icon = s.icon;
  return (
    <span
      title={s.hint}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        s.className,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {s.label}
    </span>
  );
}

export const STATUS_LABELS = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.label])) as Record<
  ReportStatus,
  string
>;
