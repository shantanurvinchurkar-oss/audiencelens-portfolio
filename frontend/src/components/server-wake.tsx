"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { API_BASE_URL } from "@/lib/api";

const SHOW_AFTER_MS = 2500;
const GIVE_UP_MS = 120_000;

/**
 * The free hosting tier puts the API to sleep when idle, and the first request can take
 * about a minute. Ping /health on load and, if it is slow, tell the visitor what is happening
 * instead of showing an empty page.
 */
export function ServerWake() {
  const [state, setState] = useState<"checking" | "waking" | "ready" | "down">("checking");

  useEffect(() => {
    let done = false;
    const slow = setTimeout(() => !done && setState("waking"), SHOW_AFTER_MS);
    const started = Date.now();
    const ping = async () => {
      while (!done && Date.now() - started < GIVE_UP_MS) {
        try {
          const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
          if (res.ok) {
            done = true;
            setState("ready");
            return;
          }
        } catch {
          // Server still starting; try again shortly.
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (!done) setState("down");
    };
    void ping();
    return () => {
      done = true;
      clearTimeout(slow);
    };
  }, []);

  if (state !== "waking" && state !== "down") return null;
  return (
    <div
      role="status"
      className="bg-primary text-primary-foreground fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 px-4 py-2 text-center text-sm shadow"
    >
      {state === "waking" ? (
        <>
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          Waking up the free demo server. This can take up to a minute on the first visit.
        </>
      ) : (
        <>The demo server is not responding. Please refresh the page in a minute.</>
      )}
    </div>
  );
}
