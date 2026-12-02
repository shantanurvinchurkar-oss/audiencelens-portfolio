"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCompact, formatExact } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Rounded audience size, with the exact count in a tooltip. */
export function AudienceSize({
  value,
  unit = "consumers",
  className,
}: {
  value: number | null | undefined;
  unit?: string;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            "tabular decoration-muted-foreground/50 cursor-help underline decoration-dotted underline-offset-4",
            className,
          )}
        >
          {formatCompact(value)}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        Exactly {formatExact(value)} {unit}
      </TooltipContent>
    </Tooltip>
  );
}
