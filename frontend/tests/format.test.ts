import { describe, expect, it } from "vitest";

import { formatCompact, formatExact, formatPercent, indexBand } from "@/lib/format";

describe("formatCompact", () => {
  it("rounds audience sizes", () => {
    expect(formatCompact(25_000)).toBe("25.0K");
    expect(formatCompact(19_747)).toBe("19.7K");
    expect(formatCompact(1_250_000)).toBe("1.3M");
    expect(formatCompact(842)).toBe("842");
  });
  it("promotes to the next unit instead of showing 1000.0K", () => {
    expect(formatCompact(999_990)).toBe("1.0M");
  });
  it("handles missing values", () => {
    expect(formatCompact(null)).toBe("—");
    expect(formatCompact(Number.NaN)).toBe("—");
  });
});

describe("formatExact / formatPercent", () => {
  it("formats exact counts with separators", () => {
    expect(formatExact(25_000)).toBe("25,000");
  });
  it("formats shares as percentages", () => {
    expect(formatPercent(0.1834)).toBe("18.3%");
    expect(formatPercent(undefined)).toBe("—");
  });
});

describe("indexBand", () => {
  it("applies the discovery thresholds", () => {
    expect(indexBand(130)).toBe("over");
    expect(indexBand(129.4)).toBe("neutral");
    expect(indexBand(129.6)).toBe("over"); // displayed as 130
    expect(indexBand(79.4)).toBe("under");
    expect(indexBand(100)).toBe("neutral");
    expect(indexBand(80)).toBe("neutral");
    expect(indexBand(79.5)).toBe("neutral"); // displayed as 80
  });
  it("treats missing or infinite values as unknown (e.g. zero denominators)", () => {
    expect(indexBand(null)).toBe("unknown");
    expect(indexBand(Number.POSITIVE_INFINITY)).toBe("unknown");
  });
});
