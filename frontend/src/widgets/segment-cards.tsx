"use client";

import { ArrowRight, Megaphone, Sparkle } from "lucide-react";

import { AudienceSize } from "@/components/audience-size";
import { IndexBadge } from "@/components/index-badge";
import { formatPercent } from "@/lib/format";
import type { SegmentCard, WidgetProps } from "@/widgets/types";

export function SegmentCardsWidget({ data, context }: WidgetProps<SegmentCard[]>) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {data.map((s) => (
        <button
          key={s.key}
          type="button"
          onClick={() => context.onSelectSegment?.(s.key)}
          className="group bg-card hover:border-primary/40 focus-visible:ring-ring/50 flex flex-col overflow-hidden rounded-xl border text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-[3px] focus-visible:outline-none"
          aria-label={`Open persona for ${s.name}`}
        >
          <span className="h-1.5 w-full" style={{ background: `var(--${s.color})` }} aria-hidden="true" />
          <span className="flex flex-1 flex-col gap-3 p-4">
            <span>
              <span className="block leading-snug font-semibold">{s.name}</span>
              <span className="text-muted-foreground mt-1 flex items-baseline gap-2 text-sm">
                <AudienceSize value={s.size} className="text-foreground font-medium" />
                {formatPercent(s.share_of_audience, 0)} of this report&apos;s audience
              </span>
            </span>
            <span className="bg-muted/60 flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs">
              <span>
                Purchase propensity <span className="tabular font-semibold">{s.avg_propensity?.toFixed(1) ?? "—"}</span>
              </span>
              <IndexBadge value={s.propensity_index} />
            </span>
            <span className="space-y-1">
              <span className="text-muted-foreground block text-[11px] font-medium tracking-wide uppercase">
                Key characteristics
              </span>
              {s.key_characteristics.map((k) => (
                <span key={k.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate" title={k.label}>
                    {k.label}
                  </span>
                  <IndexBadge value={k.index} />
                </span>
              ))}
            </span>
            {s.insight && (
              <span className="text-muted-foreground flex items-start gap-1.5 text-xs">
                <Sparkle className="mt-0.5 size-3 shrink-0" aria-hidden="true" /> {s.insight}
              </span>
            )}
            <span className="space-y-1">
              <span className="text-muted-foreground flex items-center gap-1 text-[11px] font-medium tracking-wide uppercase">
                <Megaphone className="size-3" aria-hidden="true" /> Channel opportunities
              </span>
              {s.opportunities.length ? (
                s.opportunities.map((o) => (
                  <span key={o.label} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate" title={o.label}>
                      {o.label}
                    </span>
                    <IndexBadge value={o.index} />
                  </span>
                ))
              ) : (
                <span className="text-muted-foreground text-xs">No channel over-indexes strongly.</span>
              )}
            </span>
            <span className="text-primary mt-auto flex items-center gap-1 pt-1 text-xs font-medium">
              Open persona <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
