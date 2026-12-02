"use client";

import { Download, FileSpreadsheet, FileText, Presentation, PencilLine, Share2, UploadCloud } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PublishDialog } from "@/components/workflow/publish-dialog";
import { ShareDialog } from "@/components/workflow/share-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { contextFromLocation } from "@/lib/ai";
import { ApiError, apiDownload } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useEditMode } from "@/lib/edit-mode";
import { useReport } from "@/lib/queries";
import { cn } from "@/lib/utils";

const FORMATS = [
  { key: "csv", label: "CSV", hint: "Every behavior and demographic row", icon: FileText },
  { key: "xlsx", label: "Excel", hint: "Data, summary, and metric definitions", icon: FileSpreadsheet },
  { key: "pptx", label: "PowerPoint", hint: "Summary deck with charts", icon: Presentation },
] as const;

function needsReport() {
  toast.info("Open a report first", {
    description: "Export, share, edit, and publish work on the report you're viewing.",
  });
}

export async function runExport(slug: string, segment: string, format: (typeof FORMATS)[number]) {
  const id = toast.loading(`Preparing ${format.label}…`);
  try {
    const r = await apiDownload(
      `/api/v1/reports/${slug}/export?format=${format.key}&segment=${encodeURIComponent(segment)}`,
    );
    toast.success(`Downloaded ${r.filename}`, {
      id,
      description: `${Math.max(1, Math.round(r.bytes / 1024))} KB${r.serverMs !== null ? `, built in ${r.serverMs} ms` : ""}`,
    });
  } catch (e) {
    toast.error(`${format.label} export failed`, { id, description: e instanceof ApiError ? e.message : String(e) });
  }
}

/** Export, Share, Edit, and Publish in the top bar. They act on the report in the URL and
 *  appear only for roles that may use them. */
export function ReportActions() {
  const pathname = usePathname();
  const params = useSearchParams();
  const ctx = contextFromLocation(pathname, new URLSearchParams(params.toString()));
  const report = useReport(ctx?.report ?? "");
  const { can } = useAuth();
  const { editMode, setEditMode } = useEditMode();
  const [shareOpen, setShareOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const slug = ctx?.report;
  const segment = ctx?.segment ?? "total";
  const tab = params.get("tab") ?? "overview";
  const editableTab = tab === "overview" || tab === "persona";
  const segmentName =
    segment === "total" ? "All segments" : (report.data?.segments.find((s) => s.key === segment)?.name ?? segment);

  return (
    <>
      {can("export") && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={slug ? undefined : needsReport}
            >
              <Download /> <span className="hidden lg:inline">Export</span>
            </Button>
          </DropdownMenuTrigger>
          {slug && (
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="font-normal">
                <span className="text-muted-foreground block text-xs">Export audience</span>
                {segmentName}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {FORMATS.map((f) => (
                <DropdownMenuItem key={f.key} onSelect={() => void runExport(slug, segment, f)} className="items-start">
                  <f.icon className="mt-0.5" />
                  <span className="flex flex-col">
                    <span className="font-medium">{f.label}</span>
                    <span className="text-muted-foreground text-xs">{f.hint}</span>
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          )}
        </DropdownMenu>
      )}
      {can("share") && (
        <Button
          variant="ghost"
          size="sm"
          className="hidden sm:inline-flex"
          onClick={() => (slug ? setShareOpen(true) : needsReport())}
        >
          <Share2 /> <span className="hidden lg:inline">Share</span>
        </Button>
      )}
      {can("edit_reports") && slug && (
        <Button
          variant={editMode ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={editMode}
          disabled={!editableTab}
          title={editableTab ? undefined : "Layouts can be edited on the Overview and Persona tabs"}
          onClick={() => setEditMode(!editMode)}
          className={cn("hidden sm:inline-flex", editMode && "ring-primary/40 ring-1")}
        >
          <PencilLine /> <span className="hidden lg:inline">{editMode ? "Done editing" : "Edit"}</span>
        </Button>
      )}
      {can("publish") && slug && (
        <Button size="sm" onClick={() => setPublishOpen(true)}>
          <UploadCloud />{" "}
          <span className="hidden sm:inline">{report.data?.published_version ? "Republish" : "Publish"}</span>
        </Button>
      )}
      {slug && <ShareDialog slug={slug} open={shareOpen} onOpenChange={setShareOpen} />}
      {slug && report.data && <PublishDialog report={report.data} open={publishOpen} onOpenChange={setPublishOpen} />}
    </>
  );
}
