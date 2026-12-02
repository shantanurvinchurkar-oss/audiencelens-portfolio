import { describe, expect, it } from "vitest";

import { filterRows, sortRows, topDivergence } from "@/components/compare/logic";
import { lensArea, vennLayout } from "@/components/overlap/venn";
import { defaultName, formatMetric } from "@/components/report/custom-metrics";
import { colorVar } from "@/lib/colors";
import type { CompareRow } from "@/lib/queries";

const cell = (index: number | null, rate = 0.2, low = false) => ({
  count: low ? 10 : 100,
  rate,
  index,
  band: "neutral",
  low_support: low,
});
const row = (
  key: string,
  section: string,
  cells: ReturnType<typeof cell>[],
  divergence: number | null,
): CompareRow => ({
  key,
  label: key,
  section,
  kind: "behavior",
  description: "",
  reference_rate: 0.2,
  cells,
  divergence,
  spread: null,
  high: divergence === null ? null : 0,
  low: divergence === null ? null : 1,
});

const rows = [
  row("Gaming weekly", "media", [cell(200), cell(80)], 120),
  row("Gardens at home", "passions", [cell(90), cell(110)], 20),
  row("Rare hobby", "passions", [cell(null, 0.01, true), cell(150, 0.02)], null),
];

describe("compare table logic", () => {
  it("filters by section and words", () => {
    expect(filterRows(rows, "passions", "").map((r) => r.key)).toEqual(["Gardens at home", "Rare hobby"]);
    expect(filterRows(rows, "all", "gaming WEEKLY").map((r) => r.key)).toEqual(["Gaming weekly"]);
  });
  it("sorts by a column and sinks low-sample cells", () => {
    const sorted = sortRows(rows, { by: "column", column: 0, desc: true }, "index");
    expect(sorted.map((r) => r.key)).toEqual(["Gaming weekly", "Gardens at home", "Rare hobby"]);
    const asc = sortRows(rows, { by: "column", column: 0, desc: false }, "index");
    expect(asc.at(-1)?.key).toBe("Rare hobby");
  });
  it("ranks divergence and skips rows nobody really has", () => {
    expect(topDivergence(rows).map((r) => r.key)).toEqual(["Gaming weekly", "Gardens at home"]);
  });
});

describe("venn layout", () => {
  it("draws the overlap area in proportion to shared consumers", () => {
    const { r1, r2, d } = vennLayout(1000, 500, 200, 80);
    const scale = (Math.PI * 80 * 80) / 1000;
    expect(Math.PI * r1 * r1).toBeCloseTo(1000 * scale, 3);
    expect(Math.PI * r2 * r2).toBeCloseTo(500 * scale, 3);
    expect(lensArea(r1, r2, d)).toBeCloseTo(200 * scale, 1);
  });
  it("separates circles with nothing shared and nests a subset", () => {
    const apart = vennLayout(100, 100, 0);
    expect(apart.d).toBeCloseTo(apart.r1 + apart.r2, 3);
    const nested = vennLayout(100, 40, 40);
    expect(nested.d).toBeLessThanOrEqual(nested.r1 - nested.r2 + 1e-6);
  });
});

describe("custom metric display", () => {
  it("formats each metric type", () => {
    expect(formatMetric(142.4, "index")).toBe("142");
    expect(formatMetric(0.25, "signed_percent")).toBe("+25%");
    expect(formatMetric(-0.1, "signed_percent")).toBe("-10%");
    expect(formatMetric(null, "percent")).toBe("n/a");
  });
  it("builds short default names", () => {
    expect(defaultName("bdi", "Purchased Peakform Athletics in the last 12 months")).toBe("BDI: Peakform Athletics");
    expect(defaultName("lift", "Plays video games weekly")).toBe("Lift: Plays video games weekly");
    expect(defaultName("relative_propensity")).toBe("Relative purchase propensity");
  });
});

describe("colorVar", () => {
  it("maps tokens to CSS variables", () => {
    expect(colorVar("series-3")).toBe("var(--series-3)");
    expect(colorVar("neutral")).toBe("var(--muted-foreground)");
  });
});
