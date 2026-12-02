"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api";

/** Grounded AI assistant: API types, hooks and small pure helpers (tested in tests/ai.test.ts). */

export type AiStatement = { text: string; metric_ids: string[] };
export type AiMetric = {
  id: string;
  label: string;
  value: number;
  unit: "percent" | "index" | "count" | "ratio" | string;
  audience: string | null;
  display: string;
  reference: number | null;
  reference_display: string | null;
  cited: boolean;
};
export type AiAnswer = {
  status: "ok" | "unsupported";
  mode: "mock" | "claude" | "none";
  intent: string | null;
  audiences?: string[];
  answer: { facts: AiStatement[]; recommendations: AiStatement[]; follow_ups: string[] };
  message: string | null;
  metrics: AiMetric[];
  grounding: { checked: number; removed: { text: string; unsupported_numbers?: string[] }[] };
  elapsed_ms: number;
};
export type AiStatus = { mode: "mock" | "claude"; model: string | null; requests_per_minute: number };
export type AiContext = { report: string; segment: string };
export type HistoryTurn = { role: "user" | "assistant"; content: string };
export type ChatTurn = {
  id: number;
  question: string;
  context: AiContext;
  contextLabel: string;
  answer?: AiAnswer;
  error?: string;
};

export const useAiStatus = () =>
  useQuery({ queryKey: ["ai-status"], queryFn: () => apiGet<AiStatus>("/api/v1/ai/status"), staleTime: 60_000 });

export const useAiSuggestions = (segment: string) =>
  useQuery({
    queryKey: ["ai-suggestions", segment],
    queryFn: () => apiGet<{ suggestions: string[] }>(`/api/v1/ai/suggestions?segment=${encodeURIComponent(segment)}`),
    staleTime: 5 * 60_000,
  });

export const askAi = (ctx: AiContext, question: string, history: HistoryTurn[]) =>
  apiPost<AiAnswer>("/api/v1/ai/ask", { ...ctx, question, history });

/** The report and segment the assistant should use, read from the current URL. */
export function contextFromLocation(pathname: string, params: URLSearchParams): AiContext | null {
  const m = pathname.match(/^\/reports\/([^/]+)\/?$/);
  if (!m) return null;
  return { report: decodeURIComponent(m[1]), segment: params.get("segment") ?? "total" };
}

const sameContext = (a: AiContext, b: AiContext) => a.report === b.report && a.segment === b.segment;

/** Earlier turns about the same audience, oldest first, capped so requests stay small. */
export function buildHistory(turns: ChatTurn[], ctx: AiContext, maxTurns = 3): HistoryTurn[] {
  return turns
    .filter((t) => t.answer?.status === "ok" && sameContext(t.context, ctx))
    .slice(-maxTurns)
    .flatMap((t) => [
      { role: "user" as const, content: t.question },
      { role: "assistant" as const, content: t.answer!.answer.facts.map((f) => f.text).join("\n") },
    ]);
}

/** Metrics a statement cites, in the order it cites them. */
export function citedMetrics(statement: AiStatement, metrics: AiMetric[]): AiMetric[] {
  const byId = new Map(metrics.map((m) => [m.id, m]));
  return statement.metric_ids.map((id) => byId.get(id)).filter((m): m is AiMetric => !!m);
}

/** Lets any page open the assistant, optionally asking a question straight away. */
export const ASK_EVENT = "audiencelens:ask-ai";
export function openAssistant(question?: string) {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: { question } }));
}
