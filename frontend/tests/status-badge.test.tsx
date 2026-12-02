import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { IndexBadge } from "@/components/index-badge";
import { StatusBadge } from "@/components/status-badge";

describe("StatusBadge", () => {
  it.each([
    ["published", "Published"],
    ["draft", "Draft"],
    ["updated_draft", "Unpublished changes"],
    ["error", "Error"],
  ] as const)("shows a text label for %s (never color alone)", (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe("IndexBadge", () => {
  it("announces the band to screen readers", () => {
    render(<IndexBadge value={152} />);
    expect(screen.getByText("152")).toBeInTheDocument();
    expect(screen.getByText(/Over-indexes/)).toBeInTheDocument();
  });
  it("shows n/a when the index cannot be calculated", () => {
    render(<IndexBadge value={null} />);
    expect(screen.getByText("n/a")).toBeInTheDocument();
  });
});
