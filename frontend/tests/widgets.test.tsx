import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { isEmptyData, resolveSource, toMeasureRows, topInsight } from "@/widgets/data";
import { RenderWidget, WIDGET_REGISTRY } from "@/widgets/registry";
import type { WidgetConfig } from "@/widgets/types";

const behavior = (key: string, rate: number, index: number | null, count = 100) => ({
  key,
  label: key.toUpperCase(),
  section: "media",
  category: "channel",
  description: "",
  brand_id: null,
  count,
  rate,
  reference_rate: 0.2,
  index,
  band: index !== null && index >= 130 ? "over" : "neutral",
});

describe("resolveSource", () => {
  const payload = { sections: { media: { rows: [1, 2] } } };
  it("follows dotted paths", () => {
    expect(resolveSource(payload, "sections.media.rows")).toEqual([1, 2]);
  });
  it("returns undefined for a missing path instead of throwing", () => {
    expect(resolveSource(payload, "sections.purchase.rows")).toBeUndefined();
  });
});

describe("toMeasureRows / isEmptyData", () => {
  it("normalizes behavior rows", () => {
    const [row] = toMeasureRows([behavior("tv", 0.3, 150)]);
    expect(row).toMatchObject({ id: "tv", label: "TV", value: 0.3, reference: 0.2, index: 150 });
  });
  it("normalizes dimension blocks", () => {
    const block = {
      dimension: "generation",
      label: "Generation",
      rows: [
        { category: "gen_z", label: "Gen Z", count: 40, share: 0.4, reference_share: 0.2, index: 200, band: "over" },
      ],
    };
    expect(toMeasureRows(block)[0]).toMatchObject({ label: "Gen Z", value: 0.4, index: 200 });
    expect(isEmptyData(block)).toBe(false);
    expect(isEmptyData({ ...block, rows: [{ ...block.rows[0], count: 0 }] })).toBe(true);
  });
  it("treats missing data and empty lists as empty", () => {
    expect(isEmptyData(undefined)).toBe(true);
    expect(isEmptyData([])).toBe(true);
  });
});

describe("topInsight", () => {
  it("names the strongest well-supported over-index", () => {
    const rows = toMeasureRows([behavior("a", 0.3, 140), behavior("b", 0.4, 300, 5), behavior("c", 0.3, 120)]);
    expect(topInsight(rows)).toContain("A (index 140");
  });
  it("says so when nothing stands out", () => {
    expect(topInsight(toMeasureRows([behavior("a", 0.2, 102)]))).toMatch(/No strong over-indexing/);
  });
});

const widget = (over: Partial<WidgetConfig>): WidgetConfig =>
  ({
    id: 1,
    widget_key: "w",
    tab: "persona",
    section: "media",
    widget_type: "ranked_list",
    title: "Test widget",
    description: "",
    data_source: "sections.media.rows",
    config: {},
    position: 0,
    is_visible: true,
    ...over,
  }) as WidgetConfig;

const ctx = { reportSlug: "r", segment: "s" };

describe("RenderWidget", () => {
  it("has a component for every widget type the API can send", () => {
    for (const t of [
      "kpi",
      "narrative",
      "segment_cards",
      "ranked_list",
      "horizontal_comparison",
      "bar",
      "donut",
      "table",
      "heatmap",
      "geo",
      "signal_tiles",
    ]) {
      expect(WIDGET_REGISTRY[t as keyof typeof WIDGET_REGISTRY]).toBeDefined();
    }
  });
  it("shows an error card for an unknown type instead of crashing", () => {
    render(
      <RenderWidget widget={widget({ widget_type: "mystery" as never })} payload={{}} state="ready" context={ctx} />,
    );
    expect(screen.getByText(/Unknown widget type "mystery"/)).toBeInTheDocument();
  });
  it("shows the empty state when the data source resolves to nothing", () => {
    render(<RenderWidget widget={widget({})} payload={{ sections: {} }} state="ready" context={ctx} />);
    expect(screen.getByText("Test widget")).toBeInTheDocument();
    expect(screen.getByText(/no data|not enough/i)).toBeInTheDocument();
  });
});
