/** Shapes shared by the widget registry and the report data APIs. */

export type Band = "over" | "under" | "neutral" | "unknown";

export type WidgetType =
  | "kpi"
  | "bar"
  | "donut"
  | "horizontal_comparison"
  | "table"
  | "heatmap"
  | "geo"
  | "narrative"
  | "ranked_list"
  | "segment_cards"
  | "signal_tiles";

export type WidgetConfig = {
  id: number;
  widget_key: string;
  tab: string;
  section: string;
  widget_type: WidgetType;
  title: string;
  description: string;
  data_source: string;
  config: {
    measure?: "rate" | "share" | "index";
    metric?: "index" | "rate";
    limit?: number;
    orientation?: "horizontal" | "vertical";
    sort?: string;
    group_by?: string;
    /** Grid width: full, half, third, two_thirds, quarter. */
    span?: "full" | "half" | "third" | "two_thirds" | "quarter";
  };
  position: number;
};

/** A yes/no behavior measured in the audience and the reference population. */
export type BehaviorRow = {
  key: string;
  label: string;
  section: string;
  category: string;
  description: string;
  count: number;
  rate: number | null;
  reference_rate: number | null;
  index: number | null;
  band: Band;
};

/** One category of a demographic dimension. */
export type DimensionRow = {
  category: string;
  count: number;
  share: number | null;
  reference_share: number | null;
  index: number | null;
  band: Band;
  label?: string;
  dimension_label?: string;
};

export type DimensionBlock = {
  dimension: string;
  label: string;
  description: string;
  denominator: string;
  rows: DimensionRow[];
};

export type Kpi = {
  label: string;
  value: number | null;
  format: "count" | "integer" | "score" | "percent" | "currency" | "text";
  hint: string;
  definition: string;
  index: number | null;
};

export type Signal = Omit<Kpi, "value" | "hint"> & { value: number | string | null; detail: string; band: Band };

export type Narrative = { kind: "calculated" | "ai"; title: string; bullets: string[]; note: string };

export type SegmentCard = {
  key: string;
  name: string;
  description: string;
  color: string;
  size: number;
  share_of_audience: number | null;
  share_of_population: number | null;
  avg_propensity: number | null;
  propensity_index: number | null;
  key_characteristics: { label: string; index: number | null }[];
  insight: string | null;
  opportunities: { label: string; index: number | null }[];
};

export type Heatmap = {
  description: string;
  columns: { key: string; label: string }[];
  rows: {
    key: string;
    label: string;
    color: string;
    cells: { key: string; value: number | null; rate: number | null }[];
  }[];
};

export type BrandRow = BehaviorRow & {
  brand: string;
  price_tier: string;
  household_penetration: number | null;
  bdi: number | null;
};

/** Normalized row the generic chart widgets draw. */
export type MeasureRow = {
  id: string;
  label: string;
  value: number | null;
  reference: number | null;
  index: number | null;
  band: Band;
  count: number;
  hint?: string;
};

export type WidgetProps<T = unknown> = {
  widget: WidgetConfig;
  data: T;
  context: WidgetContext;
};

export type WidgetContext = {
  reportSlug: string;
  segment: string;
  onSelectSegment?: (key: string) => void;
};
