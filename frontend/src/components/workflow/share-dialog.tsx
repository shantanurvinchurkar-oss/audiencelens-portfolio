"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { type ShareInfo, shareReport } from "@/lib/workflow";

function ShareBody({ slug }: { slug: string }) {
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    shareReport(slug).then(
      (r) => live && setInfo(r),
      (e) => live && setError(e instanceof ApiError ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [slug]);
  const url = info ? `${window.location.origin}${info.path}` : "";
  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <Link2 className="text-primary size-4" aria-hidden="true" />
        <DialogTitle className="font-semibold">Share report</DialogTitle>
      </div>
      <DialogDescription className="text-muted-foreground text-sm">
        {info?.note ?? "Creating the link…"}
      </DialogDescription>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {info && (
        <>
          <div className="flex gap-2">
            <Input readOnly value={url} aria-label="Share link" onFocus={(e) => e.target.select()} />
            <Button
              onClick={async () => {
                await navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
              }}
            >
              {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="text-muted-foreground text-xs">
            {info.published_version
              ? `Viewers see published version ${info.published_version}.`
              : "This report isn't published yet, so only editors can open the link."}
            {info.status === "updated_draft" && " Your unpublished changes won't show until you republish."}
          </p>
        </>
      )}
    </div>
  );
}

export function ShareDialog({
  slug,
  open,
  onOpenChange,
}: {
  slug: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <ShareBody slug={slug} />}</DialogContent>
    </Dialog>
  );
}
