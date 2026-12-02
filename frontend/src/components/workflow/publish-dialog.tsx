"use client";

import { History, Loader2, Undo2, UploadCloud } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { ReportListItem } from "@/lib/queries";
import { usePublishing, useVersions } from "@/lib/workflow";

const STATE_TEXT: Record<string, string> = {
  draft: "Not published yet. Publishing creates version 1 and makes the report visible to viewers.",
  updated_draft: "Viewers see the last published version. Republish to show them your changes.",
  published: "Viewers see the current layout. Edit the report to make changes, then republish.",
};

function PublishBody({ report, onDone }: { report: ReportListItem; onDone: () => void }) {
  const versions = useVersions(report.slug);
  const { publish, discard } = usePublishing(report.slug);
  const { can } = useAuth();
  const [summary, setSummary] = useState("");
  const pending = report.status !== "published";
  const next = (report.published_version ?? 0) + 1;
  const err = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

  return (
    <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
      <div className="flex flex-wrap items-center gap-2">
        <UploadCloud className="text-primary size-4" aria-hidden="true" />
        <DialogTitle className="font-semibold">{report.published_version ? "Republish" : "Publish"} report</DialogTitle>
        <StatusBadge status={report.status} />
      </div>
      <DialogDescription className="text-muted-foreground text-sm">{STATE_TEXT[report.status]}</DialogDescription>

      {pending && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            publish.mutate(summary.trim(), {
              onSuccess: (r) => {
                toast.success(`Published version ${r.published_version}`, {
                  description: "The share link now shows this version.",
                });
                setSummary("");
                onDone();
              },
              onError: (e) => toast.error("Not published", { description: err(e) }),
            });
          }}
        >
          <label htmlFor="change-summary" className="text-sm font-medium">
            What changed? <span className="text-muted-foreground font-normal">(shown in version history)</span>
          </label>
          <textarea
            id="change-summary"
            required
            minLength={3}
            maxLength={500}
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder={
              report.published_version ? "For example: Added a channels chart to the Overview" : "Initial publication"
            }
            className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={publish.isPending || summary.trim().length < 3}>
              {publish.isPending ? <Loader2 className="animate-spin" /> : <UploadCloud />} Publish version {next}
            </Button>
            {report.status === "updated_draft" && can("edit_reports") && (
              <Button
                type="button"
                variant="outline"
                disabled={discard.isPending}
                onClick={() =>
                  discard.mutate(undefined, {
                    onSuccess: () => {
                      toast("Unpublished changes discarded", {
                        description: `Back to version ${report.published_version}.`,
                      });
                      onDone();
                    },
                    onError: (e) => toast.error("Could not discard", { description: err(e) }),
                  })
                }
              >
                <Undo2 /> Discard changes
              </Button>
            )}
          </div>
        </form>
      )}

      <section aria-labelledby="history-h" className="space-y-2">
        <h3 id="history-h" className="flex items-center gap-1.5 text-sm font-semibold">
          <History className="size-4" aria-hidden="true" /> Version history
        </h3>
        {versions.isLoading && <p className="text-muted-foreground text-sm">Loading…</p>}
        {versions.data?.length === 0 && <p className="text-muted-foreground text-sm">No published versions yet.</p>}
        <ol className="space-y-2">
          {versions.data?.map((v) => (
            <li key={v.version} className="rounded-md border px-3 py-2 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">
                  Version {v.version}
                  {v.version === report.published_version && (
                    <span className="text-status-published ml-2 text-xs">Live</span>
                  )}
                </span>
                <span className="text-muted-foreground text-xs">
                  {formatDate(v.published_at)}
                  {v.published_by ? ` · ${v.published_by}` : ""}
                </span>
              </div>
              <p className="text-muted-foreground">{v.change_summary}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function PublishDialog({
  report,
  open,
  onOpenChange,
}: {
  report: ReportListItem;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <PublishBody report={report} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}
