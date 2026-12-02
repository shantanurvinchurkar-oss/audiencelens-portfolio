"use client";

import { AudienceSize } from "@/components/audience-size";
import { IndexBadge } from "@/components/index-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatValue } from "@/widgets/format";
import type { Signal, WidgetProps } from "@/widgets/types";

export function SignalTilesWidget({ data }: WidgetProps<Signal[]>) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
      {data.map((s) => (
        <Tooltip key={s.label}>
          <TooltipTrigger asChild>
            <div tabIndex={0} className="bg-card flex min-w-0 flex-col gap-1.5 rounded-xl border p-4 shadow-xs">
              <span className="text-muted-foreground text-xs">{s.label}</span>
              <span
                className={`leading-tight font-semibold ${s.format === "text" ? "line-clamp-2 text-sm" : "text-2xl tracking-tight"}`}
                title={typeof s.value === "string" ? s.value : undefined}
              >
                {s.format === "count" ? <AudienceSize value={s.value as number} /> : formatValue(s.value, s.format)}
              </span>
              <span className="mt-auto flex items-center justify-between gap-1">
                <span className="text-muted-foreground truncate text-[11px]">{s.detail}</span>
                {s.index !== null && <IndexBadge value={s.index} />}
              </span>
            </div>
          </TooltipTrigger>
          {s.definition && <TooltipContent>{s.definition}</TooltipContent>}
        </Tooltip>
      ))}
    </div>
  );
}
