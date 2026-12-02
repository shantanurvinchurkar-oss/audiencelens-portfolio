import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AnswerView } from "@/components/ai/answer-view";
import { type AiAnswer, type ChatTurn, buildHistory, citedMetrics, contextFromLocation } from "@/lib/ai";

const metric = (id: string, cited = true) => ({
  id,
  label: `Metric ${id}`,
  value: 1,
  unit: "index",
  audience: "Digital-First Consumers",
  display: "152",
  reference: 100,
  reference_display: "100",
  cited,
});

const answer = (over: Partial<AiAnswer> = {}): AiAnswer => ({
  status: "ok",
  mode: "mock",
  intent: "channels",
  answer: {
    facts: [{ text: "Social ads reach 66% (index 188).", metric_ids: ["m1"] }],
    recommendations: [{ text: "Lead with social ads.", metric_ids: ["m1"] }],
    follow_ups: ["Which brands over-index?"],
  },
  message: null,
  metrics: [metric("m1"), metric("m2", false)],
  grounding: { checked: 2, removed: [] },
  elapsed_ms: 5,
  ...over,
});

describe("assistant helpers", () => {
  it("reads report and segment from the URL", () => {
    expect(
      contextFromLocation("/reports/total-market", new URLSearchParams("tab=persona&segment=digital_first")),
    ).toEqual({ report: "total-market", segment: "digital_first" });
    expect(contextFromLocation("/reports/x", new URLSearchParams())).toEqual({ report: "x", segment: "total" });
    expect(contextFromLocation("/overlap", new URLSearchParams())).toBeNull();
  });

  it("sends only earlier answered turns about the same audience", () => {
    const ctx = { report: "r", segment: "a" };
    const turns: ChatTurn[] = [
      { id: 1, question: "q1", context: ctx, contextLabel: "", answer: answer() },
      { id: 2, question: "q2", context: { report: "r", segment: "b" }, contextLabel: "", answer: answer() },
      { id: 3, question: "q3", context: ctx, contextLabel: "", error: "boom" },
    ];
    expect(buildHistory(turns, ctx)).toEqual([
      { role: "user", content: "q1" },
      { role: "assistant", content: "Social ads reach 66% (index 188)." },
    ]);
  });

  it("resolves cited metrics and skips unknown ids", () => {
    const ms = [metric("m1"), metric("m2")];
    expect(citedMetrics({ text: "", metric_ids: ["m2", "m9", "m1"] }, ms).map((m) => m.id)).toEqual(["m2", "m1"]);
  });
});

describe("AnswerView", () => {
  it("labels calculated facts separately from AI recommendations", () => {
    render(<AnswerView answer={answer()} onFollowUp={() => {}} />);
    expect(screen.getByRole("region", { name: "Calculated facts" })).toHaveTextContent("Social ads reach 66%");
    expect(screen.getByRole("region", { name: "AI recommendations" })).toHaveTextContent("Lead with social ads.");
    expect(screen.getByText(/1 cited of 2 calculated/)).toBeInTheDocument();
    expect(screen.getByText(/2 statements checked, 0 removed/)).toBeInTheDocument();
  });

  it("asks follow-up questions and shows fallback notices", () => {
    const onFollowUp = vi.fn();
    render(<AnswerView answer={answer({ message: "Claude is unavailable." })} onFollowUp={onFollowUp} />);
    expect(screen.getByRole("status")).toHaveTextContent("Claude is unavailable.");
    fireEvent.click(screen.getByRole("button", { name: "Which brands over-index?" }));
    expect(onFollowUp).toHaveBeenCalledWith("Which brands over-index?");
  });

  it("explains what it can answer when a question is out of scope", () => {
    render(
      <AnswerView
        answer={answer({
          status: "unsupported",
          mode: "none",
          message: "I can answer questions about this audience.",
          answer: { facts: [], recommendations: [], follow_ups: ["Summarize this audience"] },
          metrics: [],
        })}
        onFollowUp={() => {}}
      />,
    );
    expect(screen.getByText("I can answer questions about this audience.")).toBeInTheDocument();
    expect(screen.queryByText(/statements checked/)).toBeNull();
  });
});
