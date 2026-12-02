"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useSyncExternalStore } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { apiGet, apiPost, type CurrentUser, getToken, setToken, type TokenResponse } from "@/lib/api";

export const DEMO_ROLES = [
  { key: "brand_viewer", label: "Brand Viewer", summary: "View reports, export, share, and ask the AI assistant" },
  { key: "analytics_consultant", label: "Analytics Consultant", summary: "Build, configure, and publish reports" },
  { key: "activation_operator", label: "Activation Operator", summary: "Manage simulated marketing activations" },
  { key: "administrator", label: "Administrator", summary: "Full access, roles, and settings" },
] as const;

export type RoleKey = (typeof DEMO_ROLES)[number]["key"];

function subscribe(cb: () => void) {
  window.addEventListener("audiencelens:auth", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("audiencelens:auth", cb);
    window.removeEventListener("storage", cb);
  };
}

export function useToken() {
  return useSyncExternalStore(subscribe, getToken, () => null);
}

export function useAuth() {
  const token = useToken();
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ["me", token],
    queryFn: () => apiGet<CurrentUser>("/api/v1/auth/me"),
    enabled: !!token,
    staleTime: Infinity,
  });

  const finish = useCallback(
    (res: TokenResponse) => {
      setToken(res.access_token);
      qc.clear();
      qc.setQueryData(["me", res.access_token], res.user);
      return res.user;
    },
    [qc],
  );

  const demoLogin = useCallback(
    async (role: RoleKey) => finish(await apiPost<TokenResponse>("/api/v1/auth/demo-login", { role })),
    [finish],
  );
  const login = useCallback(
    async (email: string, password: string) =>
      finish(await apiPost<TokenResponse>("/api/v1/auth/login", { email, password })),
    [finish],
  );
  const logout = useCallback(() => {
    setToken(null);
    qc.clear();
  }, [qc]);

  const can = useCallback((capability: string) => !!me.data?.capabilities.includes(capability), [me.data]);

  return { token, user: me.data, isLoading: !!token && me.isLoading, demoLogin, login, logout, can };
}

/** Redirects to /login when there is no valid token. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useToken();
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (hydrated && !token) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [hydrated, token, router, pathname]);

  if (!hydrated || !token) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Skeleton className="h-8 w-48" />
      </div>
    );
  }
  return <>{children}</>;
}
