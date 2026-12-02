import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CompareView } from "@/components/compare/compare-view";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ComparePayload } from "@/lib/queries";

const col = (key: string, name: string) => ({
  key,
  name,
  color: "series-1",
  size: 1000,
  share_of_population: 0.1,
  avg_propensity: 50,
  propensity_index: 100,
});
const c = (index: number | null, low = false) => ({
  count: low ? 5 : 200,
  rate: 0.3,
  index,
  band: "neutral",
  low_support: low,
});

const payload: ComparePayload = {
  columns: [col("a", "Segment A"), col("b", "Segment B")],
  rows: [
    {
      key: "x",
      label: "Streams music daily",
      section: "media",
      kind: "behavior",
      description: "",
      reference_rate: 0.2,
      cells: [c(150), c(90)],
      divergence: 60,
      spread: 0.1,
      high: 0,
      low: 1,
    },
    {
      key: "y",
      label: "Gardens at home",
      section: "passions",
      kind: "behavior",
      description: "",
      reference_rate: 0.2,
      cells: [c(110), c(null, true)],
      divergence: null,
      spread: null,
      high: null,
      low: null,
    },
  ],
  sections: [
    { key: "media", label: "Media" },
    { key: "passions", label: "Passions" },
  ],
  reference: "All consumers",
  definitions: { divergence: "Highest minus lowest index." },
};

const view = () =>
  render(
    <TooltipProvider>
      <CompareView data={payload} isLoading={false} />
    </TooltipProvider>,
  );

describe("CompareView", () => {
  it("shows one column per audience, index values, and low-sample cells", () => {
    view();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4); // metric + 2 audiences + divergence
    expect(within(table).getByText("150")).toBeInTheDocument();
    expect(within(table).getByText("low sample")).toBeInTheDocument();
  });

  it("filters rows by section", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Passions" }));
    const table = screen.getByRole("table");
    expect(within(table).queryByText("Streams music daily")).not.toBeInTheDocument();
    expect(screen.getByText(/Showing 1 of 2 rows/)).toBeInTheDocument();
  });

  it("lists the biggest difference in the divergence panel", () => {
    view();
    const panel = screen.getByRole("region", { name: "Highest divergence" });
    expect(within(panel).getByText("Streams music daily")).toBeInTheDocument();
    expect(within(panel).queryByText("Gardens at home")).not.toBeInTheDocument();
  });
});
