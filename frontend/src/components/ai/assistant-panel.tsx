"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { Loader2, RotateCcw, SendHorizontal, Sparkles, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { AnswerView } from "@/components/ai/answer-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ASK_EVENT,
  type AiContext,
  type ChatTurn,
  askAi,
  buildHistory,
  contextFromLocation,
  useAiStatus,
  useAiSuggestions,
} from "@/lib/ai";
import { ApiError } from "@/lib/api";
import { useReports } from "@/lib/queries";

export function AssistantPanel() {
  const pathname = usePathname();
  const params = useSearchParams();
  const reports = useReports();
  const status = useAiStatus();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const fromUrl = contextFromLocation(pathname, new URLSearchParams(params.toString()));
  const fallbackReport = picked ?? reports.data?.[0]?.slug ?? null;
  const ctx: AiContext | null = fromUrl ?? (fallbackReport ? { report: fallbackReport, segment: "total" } : null);
  const report = reports.data?.find((r) => r.slug === ctx?.report);
  const segmentName =
    ctx?.segment === "total"
      ? "All consumers"
      : (report?.segments.find((s) => s.key === ctx?.segment)?.name ?? ctx?.segment);
  const contextLabel = `${report?.name ?? ctx?.report ?? ""} · ${segmentName ?? ""}`;
  const suggestions = useAiSuggestions(ctx?.segment ?? "total");

  async function ask(question: string) {
    const q = question.trim();
    if (!ctx || q.length < 2 || busy) return;
    const id = nextId.current++;
    const history = buildHistory(turns, ctx);
    setTurns((t) => [...t, { id, question: q, context: ctx, contextLabel }]);
    setDraft("");
    setBusy(true);
    try {
      const answer = await askAi(ctx, q, history);
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, answer } : x)));
    } catch (e) {
      const error = e instanceof ApiError ? e.message : "Something went wrong. Try again.";
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, error } : x)));
    } finally {
      setBusy(false);
    }
  }

  const onAskEvent = useEffectEvent((question?: string) => {
    setOpen(true);
    if (question) void ask(question);
  });
  useEffect(() => {
    const handler = (e: Event) => onAskEvent((e as CustomEvent<{ question?: string }>).detail?.question);
    window.addEventListener(ASK_EVENT, handler);
    return () => window.removeEventListener(ASK_EVENT, handler);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const isMock = status.data?.mode !== "claude";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen} modal={false}>
      {/* Portal: the sticky, blurred top bar would otherwise become the panel's containing block. */}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="bg-popover text-popover-foreground animate-in slide-in-from-right fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l shadow-xl outline-none sm:w-[420px]"
        >
          <header className="flex items-center gap-2 border-b px-4 py-3">
            <Sparkles className="text-primary size-4" aria-hidden="true" />
            <DialogPrimitive.Title className="font-semibold">Ask AI</DialogPrimitive.Title>
            <Badge variant={isMock ? "secondary" : "default"} title={status.data?.model ?? undefined}>
              {isMock ? "Demo mode: built-in answers" : "Claude"}
            </Badge>
            <div className="ml-auto flex items-center gap-1">
              {turns.length > 0 && (
                <Button variant="ghost" size="icon-sm" aria-label="Clear conversation" onClick={() => setTurns([])}>
                  <RotateCcw />
                </Button>
              )}
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Close assistant">
                  <X />
                </Button>
              </DialogPrimitive.Close>
            </div>
          </header>

          <div className="bg-muted/40 border-b px-4 py-2 text-xs">
            {fromUrl ? (
              <p>
                <span className="text-muted-foreground">Asking about </span>
                <span className="font-medium">{contextLabel}</span>
              </p>
            ) : (
              <label className="flex items-center gap-2">
                <span className="text-muted-foreground shrink-0">Asking about</span>
                <select
                  className="bg-card min-w-0 flex-1 rounded border px-1.5 py-1"
                  value={ctx?.report ?? ""}
                  onChange={(e) => setPicked(e.target.value)}
                >
                  {(reports.data ?? []).map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.name} (all consumers)
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <DialogPrimitive.Description className="sr-only">
            Ask questions about the current audience. Facts come from the calculation engine.
          </DialogPrimitive.Description>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4" aria-live="polite">
            {turns.length === 0 && (
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Ask about this audience&apos;s profile, channels, brands, demographics, comparisons, or overlap. Every
                  number in an answer comes from the calculation engine and is checked before it is shown.
                </p>
                <Button size="sm" onClick={() => ask("Summarize this audience")} disabled={!ctx || busy}>
                  <Sparkles /> Summarize this audience
                </Button>
                <div className="flex flex-col items-start gap-1.5" aria-label="Suggested questions">
                  {(suggestions.data?.suggestions ?? []).slice(1).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      className="hover:bg-accent rounded-md border px-2.5 py-1.5 text-left text-xs"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={t.id} className="space-y-2">
                {(i === 0 || turns[i - 1].contextLabel !== t.contextLabel) && (
                  <p className="text-muted-foreground text-center text-[11px]">{t.contextLabel}</p>
                )}
                <p className="bg-primary text-primary-foreground ml-auto w-fit max-w-[85%] rounded-lg px-3 py-2 text-sm">
                  {t.question}
                </p>
                {t.answer && <AnswerView answer={t.answer} onFollowUp={ask} />}
                {t.error && (
                  <p role="alert" className="text-destructive text-sm">
                    {t.error}
                  </p>
                )}
                {!t.answer && !t.error && (
                  <p className="text-muted-foreground flex items-center gap-2 text-sm">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Calculating…
                  </p>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <form
            className="border-t px-4 py-3"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
          >
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about this audience…"
                aria-label="Question"
                maxLength={500}
              />
              <Button type="submit" size="icon" aria-label="Send question" disabled={busy || draft.trim().length < 2}>
                <SendHorizontal />
              </Button>
            </div>
            <p className="text-muted-foreground mt-2 text-[11px]">
              Synthetic demo data. Facts are calculated; recommendations are AI suggestions to review.
            </p>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
