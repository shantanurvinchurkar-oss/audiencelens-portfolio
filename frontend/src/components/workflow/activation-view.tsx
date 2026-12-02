"use client";

import { CheckCircle2, Clock, Loader2, Lock, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatExact, formatPercent } from "@/lib/format";
import { useReports } from "@/lib/queries";
import { cn } from "@/lib/utils";
import {
  type ActivationStatus,
  useActivationActions,
  useActivations,
  useAuditLog,
  useIntegrations,
} from "@/lib/workflow";

const STATUS: Record<ActivationStatus, { label: string; icon: typeof Clock; className: string }> = {
  queued: { label: "Queued", icon: Clock, className: "text-muted-foreground" },
  processing: { label: "Processing", icon: Loader2, className: "text-status-updated" },
  delivered: { label: "Delivered", icon: CheckCircle2, className: "text-status-published" },
};

export function ActivationStatusBadge({ status }: { status: ActivationStatus }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", s.className)}>
      <s.icon className={cn("size-3.5", status === "processing" && "animate-spin")} aria-hidden="true" />
      {s.label}
    </span>
  );
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Never";

const errText = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

export function ActivationView() {
  const { can } = useAuth();
  const canManage = can("manage_activation");
  const integrations = useIntegrations();
  const activations = useActivations();
  const reports = useReports();
  const audit = useAuditLog(can("view_audit_log"));
  const { toggle, send } = useActivationActions();

  const enabled = (integrations.data ?? []).filter((i) => i.enabled);
  const [dest, setDest] = useState("");
  const [reportSlug, setReportSlug] = useState("");
  const [segment, setSegment] = useState("");
  const destKey = enabled.some((i) => i.key === dest) ? dest : (enabled[0]?.key ?? "");
  const report = reports.data?.find((r) => r.slug === reportSlug) ?? reports.data?.[0];
  const segKey = report?.segments.some((s) => s.key === segment) ? segment : (report?.segments[0]?.key ?? "");

  return (
    <div className="space-y-8">
      <p className="bg-muted/50 rounded-md border px-3 py-2 text-sm">
        <strong>Simulated.</strong> These destinations are fictional and nothing leaves AudienceLens. A send records how
        many consumers a destination would recognize (a fixed 55% to 85% per destination and segment) and moves from
        queued to processing to delivered over about 10 seconds.
      </p>
      {!canManage && (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Lock className="size-4" aria-hidden="true" /> Your role can view destinations and send history. Activation
          Operators and Administrators can turn destinations on and send segments.
        </p>
      )}

      <section aria-labelledby="dest-h" className="space-y-3">
        <h2 id="dest-h" className="text-lg font-semibold tracking-tight">
          Destinations
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(integrations.data ?? []).map((i) => (
            <li key={i.key} className="bg-card flex items-start justify-between gap-3 rounded-xl border p-4">
              <div className="min-w-0">
                <p className="font-medium">{i.name}</p>
                <p className="text-muted-foreground text-sm">{i.channel}</p>
                <p className="text-muted-foreground mt-1 text-xs">Last send: {when(i.last_export_at)}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={i.enabled}
                aria-label={`${i.name} ${i.enabled ? "on" : "off"}`}
                disabled={!canManage || toggle.isPending}
                onClick={() =>
                  toggle.mutate(
                    { key: i.key, enabled: !i.enabled },
                    {
                      onSuccess: (r) => toast(`${r.name} turned ${r.enabled ? "on" : "off"}`),
                      onError: (e) => toast.error("Not changed", { description: errText(e) }),
                    },
                  )
                }
                className={cn(
                  "focus-visible:ring-ring/50 relative h-6 w-11 shrink-0 rounded-full border transition-colors outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-60",
                  i.enabled ? "bg-primary border-primary" : "bg-muted",
                )}
              >
                <span
                  className={cn(
                    "bg-background absolute top-0.5 left-0.5 size-[18px] rounded-full shadow transition-transform",
                    i.enabled && "translate-x-5",
                  )}
                />
                <span className="sr-only">{i.enabled ? "On" : "Off"}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {canManage && (
        <section aria-labelledby="send-h" className="bg-card space-y-3 rounded-xl border p-4">
          <h2 id="send-h" className="text-lg font-semibold tracking-tight">
            Send a segment
          </h2>
          {enabled.length === 0 ? (
            <p className="text-muted-foreground text-sm">Turn on a destination above to send a segment.</p>
          ) : (
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!report) return;
                send.mutate(
                  { integration: destKey, report: report.slug, segment: segKey },
                  {
                    onSuccess: (a) =>
                      toast.success(`Sent ${a.segment_name} to ${a.integration_name}`, {
                        description: `${formatExact(a.matched)} of ${formatExact(a.audience_size)} consumers matched (simulated).`,
                      }),
                    onError: (e) => toast.error("Not sent", { description: errText(e) }),
                  },
                );
              }}
            >
              <label className="flex flex-col gap-1 text-sm">
                Destination
                <select
                  className="bg-card h-9 rounded-md border px-2"
                  value={destKey}
                  onChange={(e) => setDest(e.target.value)}
                >
                  {enabled.map((i) => (
                    <option key={i.key} value={i.key}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Report
                <select
                  className="bg-card h-9 rounded-md border px-2"
                  value={report?.slug ?? ""}
                  onChange={(e) => setReportSlug(e.target.value)}
                >
                  {(reports.data ?? []).map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Segment
                <select
                  className="bg-card h-9 rounded-md border px-2"
                  value={segKey}
                  onChange={(e) => setSegment(e.target.value)}
                >
                  {(report?.segments ?? []).map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" disabled={send.isPending || !segKey}>
                {send.isPending ? <Loader2 className="animate-spin" /> : <Send />} Send
              </Button>
            </form>
          )}
        </section>
      )}

      <section aria-labelledby="hist-h" className="space-y-3">
        <h2 id="hist-h" className="text-lg font-semibold tracking-tight">
          Send history
        </h2>
        {activations.data?.length === 0 && <p className="text-muted-foreground text-sm">No segments sent yet.</p>}
        {!!activations.data?.length && (
          <div className="relative overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Segment</th>
                  <th className="px-3 py-2 font-medium">Destination</th>
                  <th className="px-3 py-2 text-right font-medium">Audience</th>
                  <th className="px-3 py-2 text-right font-medium">Matched</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Sent</th>
                </tr>
              </thead>
              <tbody>
                {activations.data.map((a) => (
                  <tr key={a.id} className="border-t">
                    <td className="px-3 py-2">
                      {a.segment_name}
                      <span className="text-muted-foreground block text-xs">{a.report_name}</span>
                    </td>
                    <td className="px-3 py-2">{a.integration_name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatExact(a.audience_size)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatExact(a.matched)}
                      <span className="text-muted-foreground block text-xs">{formatPercent(a.match_rate, 0)}</span>
                    </td>
                    <td className="px-3 py-2">
                      <ActivationStatusBadge status={a.status} />
                    </td>
                    <td className="text-muted-foreground px-3 py-2 text-xs">
                      {when(a.created_at)}
                      {a.created_by ? ` · ${a.created_by}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {can("view_audit_log") && (
        <section aria-labelledby="audit-h" className="space-y-3">
          <h2 id="audit-h" className="text-lg font-semibold tracking-tight">
            Audit log
          </h2>
          <p className="text-muted-foreground text-sm">
            The latest 50 actions across the workspace: sends, destination changes, publishing, edits, exports, shares,
            and AI questions.
          </p>
          <div className="relative max-h-96 overflow-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 sticky top-0 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">Who</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Target</th>
                  <th className="px-3 py-2 font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {(audit.data ?? []).map((e) => (
                  <tr key={e.id} className="border-t align-top">
                    <td className="text-muted-foreground px-3 py-2 text-xs whitespace-nowrap">{when(e.at)}</td>
                    <td className="px-3 py-2">{e.user ?? "System"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{e.action}</td>
                    <td className="px-3 py-2 text-xs">
                      {e.integration ?? e.target}
                      {e.details && <span className="text-muted-foreground block">{e.details}</span>}
                    </td>
                    <td className={cn("px-3 py-2 text-xs", e.result === "failure" && "text-status-error font-medium")}>
                      {e.result}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
