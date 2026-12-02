"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SegmentSelector } from "@/components/report/segment-selector";
import { WidgetGrid } from "@/components/report/widget-grid";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomMetrics } from "@/components/report/custom-metrics";
import { openAssistant } from "@/lib/ai";
import { type ReportListItem, personaQuery, usePersona, useWidgets } from "@/lib/queries";
import { useScrollToHash } from "@/lib/use-scroll-to-hash";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { key: "hero", label: "Key signals" },
  { key: "consumer_moments", label: "Consumer moments" },
  { key: "demographics", label: "Demographics" },
  { key: "media", label: "Media and online" },
  { key: "channels_shopping", label: "Channels and shopping" },
  { key: "purchase", label: "Purchase likelihood" },
  { key: "passions", label: "Passions and interests" },
  { key: "health_wellness", label: "Health and wellness" },
  { key: "on_demand", label: "On-demand metrics" },
] as const;

function useScrollSpy(ids: readonly string[]) {
  const [active, setActive] = useState<string>(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(`section-${id}`)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace("section-", ""));
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [ids]);
  return active;
}

export function PersonaTab({
  report,
  segment,
  onSegmentChange,
}: {
  report: ReportListItem;
  segment: string;
  onSegmentChange: (key: string) => void;
}) {
  const qc = useQueryClient();
  const widgets = useWidgets(report.slug, "persona");
  const persona = usePersona(report.slug, segment);
  useScrollToHash(!!persona.data && !!widgets.data);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const active = useScrollSpy(SECTIONS.map((s) => s.key));

  // Measure how long a segment switch takes, from click to data on screen.
  const switchStart = useRef<number | null>(null);
  const [lastSwitchMs, setLastSwitchMs] = useState<number | null>(null);
  useEffect(() => {
    if (switchStart.current !== null && !persona.isPlaceholderData && persona.data?.audience.segment === segment) {
      setLastSwitchMs(Math.round(performance.now() - switchStart.current));
      switchStart.current = null;
    }
  }, [persona.isPlaceholderData, persona.data, segment]);

  const change = (key: string) => {
    if (key === segment) return;
    switchStart.current = performance.now();
    onSegmentChange(key);
  };
  const prefetch = (key: string) => qc.prefetchQuery(personaQuery(report.slug, key));

  const updating = persona.isFetching && persona.isPlaceholderData;

  return (
    <div>
      <div className="bg-background/90 sticky top-14 z-20 -mx-4 mb-6 border-b px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentSelector report={report} value={segment} onChange={change} onPrefetch={prefetch} />
          <span className="text-muted-foreground text-xs" aria-live="polite">
            {updating ? (
              <span className="flex items-center gap-1">
                <Loader2 className="size-3 animate-spin" /> Updating…
              </span>
            ) : lastSwitchMs !== null ? (
              `Updated in ${lastSwitchMs} ms`
            ) : (
              "Index compares with all consumers (100 = average)"
            )}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => openAssistant("Summarize this audience")}
          >
            <Sparkles /> AI summary
          </Button>
        </div>
        <nav aria-label="Persona sections" className="relative mt-3 -mb-1 flex gap-1 overflow-x-auto pb-1">
          {SECTIONS.map((s) => (
            <a
              key={s.key}
              href={`#section-${s.key}`}
              aria-current={active === s.key ? "true" : undefined}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                active === s.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {s.label}
            </a>
          ))}
        </nav>
      </div>

      <div className={cn("space-y-10 transition-opacity", updating && "opacity-60")}>
        {widgets.isLoading && <Skeleton className="h-96" />}
        {SECTIONS.map((s) => {
          const sectionWidgets = (widgets.data ?? []).filter((w) => w.section === s.key);
          const isCollapsed = !!collapsed[s.key];
          return (
            <section key={s.key} id={`section-${s.key}`} className="scroll-mt-40" aria-labelledby={`h-${s.key}`}>
              <button
                type="button"
                onClick={() => setCollapsed((c) => ({ ...c, [s.key]: !c[s.key] }))}
                aria-expanded={!isCollapsed}
                aria-controls={`body-${s.key}`}
                className="mb-4 flex w-full items-center gap-2 text-left"
              >
                <h2 id={`h-${s.key}`} className="text-lg font-semibold tracking-tight">
                  {s.label}
                </h2>
                <ChevronDown
                  className={cn("text-muted-foreground size-4 transition-transform", isCollapsed && "-rotate-90")}
                />
                {s.key === "hero" && persona.data && (
                  <span className="text-muted-foreground ml-1 text-sm font-normal">{persona.data.audience.name}</span>
                )}
              </button>
              <div id={`body-${s.key}`} hidden={isCollapsed}>
                {s.key === "on_demand" ? (
                  <CustomMetrics slug={report.slug} segment={segment} />
                ) : (
                  <WidgetGrid
                    widgets={sectionWidgets}
                    payload={persona.data}
                    isLoading={persona.isLoading}
                    error={persona.error}
                    onRetry={() => persona.refetch()}
                    context={{ reportSlug: report.slug, segment, onSelectSegment: change }}
                    tab="persona"
                    section={s.key}
                  />
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
