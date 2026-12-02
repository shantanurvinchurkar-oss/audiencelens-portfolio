import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ActivationStatusBadge } from "@/components/workflow/activation-view";
import { filenameFrom } from "@/lib/api";
import { moveWithinSection } from "@/lib/workflow";
import type { WidgetConfig } from "@/widgets/types";

const w = (id: number, section: string) =>
  ({ id, section, widget_key: `w${id}`, title: `W${id}`, config: {} }) as unknown as WidgetConfig;

describe("moveWithinSection", () => {
  const all = [w(1, "a"), w(2, "b"), w(3, "a"), w(4, "a")];
  it("swaps with the nearest widget in the same section", () => {
    expect(moveWithinSection(all, 3, -1)).toEqual([3, 2, 1, 4]);
    expect(moveWithinSection(all, 1, 1)).toEqual([3, 2, 1, 4]);
    expect(moveWithinSection(all, 3, 1)).toEqual([1, 2, 4, 3]);
  });
  it("returns null at the edges of a section", () => {
    expect(moveWithinSection(all, 1, -1)).toBeNull();
    expect(moveWithinSection(all, 4, 1)).toBeNull();
    expect(moveWithinSection(all, 2, 1)).toBeNull();
    expect(moveWithinSection(all, 99, 1)).toBeNull();
  });
});

describe("filenameFrom", () => {
  it("reads the download name from Content-Disposition", () => {
    expect(filenameFrom('attachment; filename="audiencelens-x-total.pptx"')).toBe("audiencelens-x-total.pptx");
    expect(filenameFrom(null)).toBeNull();
  });
});

describe("ActivationStatusBadge", () => {
  it("shows the status as text, not color alone", () => {
    render(<ActivationStatusBadge status="processing" />);
    expect(screen.getByText("Processing")).toBeInTheDocument();
  });
});

import { defaultViewName, sortBrands, type BrandRow } from "@/lib/library";

describe("library helpers", () => {
  it("names saved views from report, tab, and segment", () => {
    expect(defaultViewName("Total Market", "persona", "Brand Loyalists")).toBe(
      "Total Market · Persona · Brand Loyalists",
    );
    expect(defaultViewName("Total Market", "overview", null)).toBe("Total Market · Overview");
  });
  it("ranks brands by a segment's BDI with missing values last", () => {
    const b = (key: string, v: number | null) => ({ key, bdi: { s: v } }) as unknown as BrandRow;
    expect(sortBrands([b("a", 90), b("b", null), b("c", 150)], "s").map((x) => x.key)).toEqual(["c", "a", "b"]);
  });
});
