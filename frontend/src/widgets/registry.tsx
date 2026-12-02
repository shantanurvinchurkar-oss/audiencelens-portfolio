"use client";

/**
 * Widget registry: maps a saved widget's `widget_type` to the component that draws it.
 * Pages never hardcode widgets; they render whatever layout the API returns.
 */
import { BarWidget } from "@/widgets/bar";
import { isEmptyData, resolveSource, toMeasureRows, topInsight } from "@/widgets/data";
import { DonutWidget } from "@/widgets/donut";
import { type WidgetState, WidgetFrame } from "@/widgets/frame";
import { GeoWidget } from "@/widgets/geo";
import { HeatmapWidget } from "@/widgets/heatmap";
import { HorizontalComparisonWidget } from "@/widgets/horizontal-comparison";
import { KpiWidget } from "@/widgets/kpi";
import { NarrativeWidget } from "@/widgets/narrative";
import { RankedListWidget } from "@/widgets/ranked-list";
import { SegmentCardsWidget } from "@/widgets/segment-cards";
import { SignalTilesWidget } from "@/widgets/signal-tiles";
import { TableWidget } from "@/widgets/table";
import type { WidgetConfig, WidgetContext, WidgetProps, WidgetType } from "@/widgets/types";

type Entry = {
  component: React.ComponentType<WidgetProps<never>>;
  /** Grid span on the 12-column report grid. */
  span: string;
  /** Render without card chrome (e.g. hero tiles). */
  bare?: boolean;
  insight?: (data: unknown) => string | null;
};

const SPANS: Record<string, string> = {
  full: "col-span-12",
  half: "col-span-12 lg:col-span-6",
  third: "col-span-12 md:col-span-6 xl:col-span-4",
  two_thirds: "col-span-12 xl:col-span-8",
  quarter: "col-span-12 sm:col-span-6 xl:col-span-3",
};

const measureInsight = (data: unknown) => topInsight(toMeasureRows(data));

export const WIDGET_REGISTRY: Record<WidgetType, Entry> = {
  kpi: { component: KpiWidget, span: "col-span-12 sm:col-span-6 xl:col-span-3" },
  narrative: { component: NarrativeWidget, span: "col-span-12 xl:col-span-6" },
  segment_cards: { component: SegmentCardsWidget, span: "col-span-12", bare: true },
  ranked_list: { component: RankedListWidget, span: "col-span-12 lg:col-span-6" },
  horizontal_comparison: {
    component: HorizontalComparisonWidget,
    span: "col-span-12 lg:col-span-6",
    insight: measureInsight,
  },
  bar: { component: BarWidget, span: "col-span-12 lg:col-span-6", insight: measureInsight },
  donut: { component: DonutWidget, span: "col-span-12 md:col-span-6 xl:col-span-4", insight: measureInsight },
  table: { component: TableWidget, span: "col-span-12" },
  heatmap: { component: HeatmapWidget, span: "col-span-12" },
  geo: { component: GeoWidget, span: "col-span-12 xl:col-span-8" },
  signal_tiles: { component: SignalTilesWidget, span: "col-span-12", bare: true },
};

/** Grid classes for a widget: its saved span, else its type's default. */
export function spanClass(widget: WidgetConfig): string {
  return (
    (widget.config.span && SPANS[widget.config.span]) || WIDGET_REGISTRY[widget.widget_type]?.span || "col-span-12"
  );
}

export function RenderWidget({
  widget,
  payload,
  state,
  error,
  onRetry,
  context,
}: {
  widget: WidgetConfig;
  payload: unknown;
  state: Exclude<WidgetState, "empty" | "ready"> | "ready";
  error?: string;
  onRetry?: () => void;
  context: WidgetContext;
}) {
  const entry = WIDGET_REGISTRY[widget.widget_type];
  if (!entry) {
    return (
      <WidgetFrame
        id={widget.widget_key}
        title={widget.title}
        state="error"
        error={`Unknown widget type "${widget.widget_type}"`}
        className="col-span-12"
      />
    );
  }
  const data = state === "ready" ? resolveSource(payload, widget.data_source) : undefined;
  const finalState: WidgetState = state !== "ready" ? state : isEmptyData(data) ? "empty" : "ready";
  const Component = entry.component as React.ComponentType<WidgetProps>;
  return (
    <WidgetFrame
      id={widget.widget_key}
      title={widget.title}
      description={widget.description || undefined}
      state={finalState}
      error={error}
      onRetry={onRetry}
      insight={finalState === "ready" && entry.insight ? entry.insight(data) : null}
      className={spanClass(widget)}
      bare={entry.bare}
    >
      {finalState === "ready" && <Component widget={widget} data={data} context={context} />}
    </WidgetFrame>
  );
}
