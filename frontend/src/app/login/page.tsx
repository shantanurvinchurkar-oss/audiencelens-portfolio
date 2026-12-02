"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";

import { Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DEMO_ROLES, type RoleKey, useAuth } from "@/lib/auth";

function LoginInner() {
  const { demoLogin, login } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      router.replace(target);
    } catch (e) {
      toast.error("Sign-in failed", { description: e instanceof Error ? e.message : String(e) });
      setBusy(null);
    }
  };

  return (
    <main className="bg-background flex min-h-svh items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <Wordmark />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">Explore AudienceLens</h1>
          <p className="text-muted-foreground mt-2 max-w-md text-sm">
            Pick a demo role to see that user&apos;s journey. Every consumer, brand, and integration here is synthetic.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {DEMO_ROLES.map((r) => (
            <button
              key={r.key}
              type="button"
              disabled={!!busy}
              onClick={() => run(r.key, () => demoLogin(r.key as RoleKey))}
              className="group bg-card hover:border-primary/50 hover:bg-accent/40 focus-visible:ring-ring/50 rounded-xl border p-4 text-left transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-60"
            >
              <span className="flex items-center justify-between font-medium">
                {r.label}
                {busy === r.key ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" />
                )}
              </span>
              <span className="text-muted-foreground mt-1 block text-sm">{r.summary}</span>
            </button>
          ))}
        </div>

        <Card className="mt-6 p-5">
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              run("form", () => login(email, password));
            }}
          >
            <p className="text-sm font-medium">Or sign in with a demo account</p>
            <label className="text-muted-foreground grid gap-1 text-xs">
              Email
              <Input
                type="email"
                autoComplete="username"
                placeholder="viewer@audiencelens.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="text-muted-foreground grid gap-1 text-xs">
              Password
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="demo1234"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <Button type="submit" disabled={!!busy} className="mt-1">
              {busy === "form" && <Loader2 className="animate-spin" />} Sign in
            </Button>
          </form>
        </Card>
        <p className="text-muted-foreground mt-6 text-center text-xs">
          Independent portfolio project with synthetic data. Demo accounts only.
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
