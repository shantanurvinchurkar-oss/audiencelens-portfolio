"use client";

import { AlertTriangle, Calculator, Lightbulb, ShieldCheck } from "lucide-react";

import { type AiAnswer, type AiMetric, type AiStatement, citedMetrics } from "@/lib/ai";
import { cn } from "@/lib/utils";

function Statement({ s, metrics, kind }: { s: AiStatement; metrics: AiMetric[]; kind: "fact" | "rec" }) {
  const cites = citedMetrics(s, metrics);
  return (
    <li className="flex gap-2">
      <span
        aria-hidden="true"
        className={cn("mt-2 size-1.5 shrink-0 rounded-full", kind === "fact" ? "bg-primary" : "bg-amber-500")}
      />
      <span className="min-w-0">
        {s.text}
        {cites.length > 0 && (
          <span className="text-muted-foreground ml-1 text-[11px] whitespace-nowrap">
            [{cites.map((c) => c.id).join(", ")}]
          </span>
        )}
      </span>
    </li>
  );
}

export function NumbersUsed({ metrics }: { metrics: AiMetric[] }) {
  if (!metrics.length) return null;
  return (
    <details className="group rounded-md border text-xs">
      <summary className="text-muted-foreground hover:text-foreground cursor-pointer px-3 py-2 select-none">
        Numbers used ({metrics.filter((m) => m.cited).length} cited of {metrics.length} calculated)
      </summary>
      <div className="relative max-h-64 overflow-auto border-t">
        <table className="w-full text-left">
          <caption className="sr-only">Metrics the calculation engine gave the assistant</caption>
          <thead className="bg-muted/60 sticky top-0">
            <tr>
              <th className="px-2 py-1 font-medium">ID</th>
              <th className="px-2 py-1 font-medium">Metric</th>
              <th className="px-2 py-1 text-right font-medium">Value</th>
              <th className="px-2 py-1 text-right font-medium">All</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.id} className={cn("border-t", !m.cited && "text-muted-foreground")}>
                <td className="px-2 py-1 font-mono">
                  {m.id}
                  {m.cited && <span className="sr-only"> (cited)</span>}
                </td>
                <td className="px-2 py-1">
                  {m.label}
                  {m.audience && <span className="text-muted-foreground block text-[11px]">{m.audience}</span>}
                </td>
                <td className="px-2 py-1 text-right tabular-nums">{m.display}</td>
                <td className="px-2 py-1 text-right tabular-nums">{m.reference_display ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function AnswerView({ answer, onFollowUp }: { answer: AiAnswer; onFollowUp: (q: string) => void }) {
  const { facts, recommendations, follow_ups } = answer.answer;
  return (
    <div className="space-y-3 text-sm">
      {answer.status === "unsupported" && <p>{answer.message}</p>}
      {answer.status === "ok" && answer.message && (
        <p role="status" className="flex gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-xs">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          {answer.message}
        </p>
      )}
      {facts.length > 0 && (
        <section aria-label="Calculated facts">
          <h4 className="text-muted-foreground mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
            <Calculator className="size-3.5" aria-hidden="true" /> Calculated facts
          </h4>
          <ul className="space-y-1.5">
            {facts.map((s, i) => (
              <Statement key={i} s={s} metrics={answer.metrics} kind="fact" />
            ))}
          </ul>
        </section>
      )}
      {recommendations.length > 0 && (
        <section aria-label="AI recommendations">
          <h4 className="text-muted-foreground mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
            <Lightbulb className="size-3.5" aria-hidden="true" /> AI recommendations
            <span className="font-normal tracking-normal normal-case">(suggestions to review, not findings)</span>
          </h4>
          <ul className="space-y-1.5">
            {recommendations.map((s, i) => (
              <Statement key={i} s={s} metrics={answer.metrics} kind="rec" />
            ))}
          </ul>
        </section>
      )}
      {answer.status === "ok" && (
        <>
          <NumbersUsed metrics={answer.metrics} />
          <p className="text-muted-foreground flex items-center gap-1 text-[11px]">
            <ShieldCheck className="size-3" aria-hidden="true" />
            Number check: {answer.grounding.checked} statements checked, {answer.grounding.removed.length} removed ·{" "}
            {answer.elapsed_ms} ms
          </p>
        </>
      )}
      {follow_ups.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Follow-up questions">
          {follow_ups.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onFollowUp(q)}
              className="hover:bg-accent rounded-full border px-2.5 py-1 text-left text-xs"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
