"use client";

import { AlertTriangle, Info, Inbox, Lightbulb } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type WidgetState = "loading" | "error" | "empty" | "ready";

/** Shared chrome for every widget: title, definition tooltip, states, and insight line. */
export function WidgetFrame({
  id,
  title,
  description,
  state,
  error,
  onRetry,
  insight,
  className,
  children,
  bare = false,
}: {
  id: string;
  title: string;
  description?: string;
  state: WidgetState;
  error?: string;
  onRetry?: () => void;
  insight?: string | null;
  className?: string;
  children?: React.ReactNode;
  bare?: boolean;
}) {
  const body =
    state === "loading" ? (
      <div className="space-y-2.5" aria-busy="true" aria-label={`Loading ${title}`}>
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    ) : state === "error" ? (
      <div role="alert" className="flex flex-col items-start gap-2 py-4 text-sm">
        <span className="text-status-error flex items-center gap-2 font-medium">
          <AlertTriangle className="size-4" /> Couldn&apos;t load this widget
        </span>
        <span className="text-muted-foreground">{error ?? "Something went wrong."}</span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    ) : state === "empty" ? (
      <div className="text-muted-foreground flex flex-col items-center gap-2 py-8 text-center text-sm">
        <Inbox className="size-5" />
        No data for this selection. Try the total audience or another segment.
      </div>
    ) : (
      children
    );

  if (bare)
    return (
      <section aria-labelledby={`${id}-title`} className={className}>
        <h3 id={`${id}-title`} className="sr-only">
          {title}
        </h3>
        {body}
      </section>
    );

  return (
    <Card
      id={id}
      data-widget-id={id}
      className={cn("min-w-0 scroll-mt-32 gap-0", className)}
      aria-labelledby={`${id}-title`}
      role="region"
    >
      <div className="flex items-start justify-between gap-2 px-5 pt-4 pb-3">
        <h3 id={`${id}-title`} className="text-sm font-semibold">
          {title}
        </h3>
        {description && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 -m-1 rounded p-1 focus-visible:ring-[3px] focus-visible:outline-none"
                aria-label={`About ${title}`}
              >
                <Info className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">{description}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className="@container flex-1 px-5 pb-4">{body}</div>
      {state === "ready" && insight && (
        <div className="text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs">
          <Lightbulb className="text-primary mt-px size-3.5 shrink-0" aria-hidden="true" />
          <span>
            <span className="sr-only">Calculated insight: </span>
            {insight}
          </span>
        </div>
      )}
    </Card>
  );
}
