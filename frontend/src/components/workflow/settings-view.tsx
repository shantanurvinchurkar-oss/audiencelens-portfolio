"use client";

import { Check, Minus } from "lucide-react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { useAiStatus } from "@/lib/ai";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

type Roles = { capabilities: string[]; roles: { key: string; label: string; capabilities: string[] }[] };

const CAPABILITY_LABELS: Record<string, string> = {
  view_reports: "View reports and search",
  use_ai: "Ask the AI assistant",
  export: "Export (CSV, Excel, PowerPoint)",
  share: "Share links",
  edit_reports: "Edit widgets and save drafts",
  custom_metrics: "Create custom metrics",
  publish: "Publish and republish",
  manage_activation: "Manage destinations and send segments",
  view_audit_log: "View the audit log",
  manage_settings: "Manage settings",
};

export function SettingsView() {
  const { user } = useAuth();
  const ai = useAiStatus();
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => apiGet<Roles>("/api/v1/auth/roles") });

  return (
    <div className="space-y-8">
      <section aria-labelledby="perm-h" className="space-y-3">
        <h2 id="perm-h" className="text-lg font-semibold tracking-tight">
          Roles and permissions
        </h2>
        <p className="text-muted-foreground text-sm">
          The API enforces this table on every action; buttons a role can&apos;t use are hidden. You are signed in as{" "}
          <strong className="text-foreground">{user?.role_label ?? "…"}</strong>. Switch roles from the profile menu.
        </p>
        <div className="relative overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">What each demo role can do</caption>
            <thead className="bg-muted/60">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Capability</th>
                {roles.data?.roles.map((r) => (
                  <th
                    key={r.key}
                    scope="col"
                    className={cn("px-3 py-2 text-center font-medium", r.key === user?.role && "bg-primary/10")}
                  >
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roles.data?.capabilities.map((c) => (
                <tr key={c} className="border-t">
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    {CAPABILITY_LABELS[c] ?? c}
                  </th>
                  {roles.data.roles.map((r) => {
                    const yes = r.capabilities.includes(c);
                    return (
                      <td key={r.key} className={cn("px-3 py-2 text-center", r.key === user?.role && "bg-primary/5")}>
                        {yes ? (
                          <Check className="text-status-published mx-auto size-4" aria-label="Allowed" />
                        ) : (
                          <Minus className="text-muted-foreground mx-auto size-4" aria-label="Not allowed" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="ai-h" className="space-y-2">
        <h2 id="ai-h" className="text-lg font-semibold tracking-tight">
          AI assistant
        </h2>
        <p className="text-sm">
          Mode:{" "}
          <strong>
            {ai.data?.mode === "claude" ? `Claude (${ai.data.model})` : "Demo mode (built-in answers, free)"}
          </strong>
          . Limit: {ai.data?.requests_per_minute ?? "…"} questions per person per minute.
        </p>
        <p className="text-muted-foreground text-sm">
          Set <code>ANTHROPIC_API_KEY</code> on the server to use Claude. The key is never sent to the browser.
        </p>
      </section>

      <section aria-labelledby="int-h" className="space-y-2">
        <h2 id="int-h" className="text-lg font-semibold tracking-tight">
          Simulated integrations
        </h2>
        <p className="text-sm">
          Destinations, sends, and the audit log are on the{" "}
          <Link href="/activation" className="text-primary underline underline-offset-2">
            Activation
          </Link>{" "}
          page.
        </p>
      </section>
    </div>
  );
}
