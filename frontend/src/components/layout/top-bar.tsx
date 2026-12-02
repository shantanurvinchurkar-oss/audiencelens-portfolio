"use client";

import { LogOut, Moon, Search, Sparkles, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Suspense, useState } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { AssistantPanel } from "@/components/ai/assistant-panel";
import { ReportActions } from "@/components/workflow/report-actions";
import { CommandPalette, useCommandPaletteHotkey } from "@/components/layout/command-palette";
import { MobileNav } from "@/components/layout/mobile-nav";
import { openAssistant } from "@/lib/ai";
import { DEMO_ROLES, type RoleKey, useAuth } from "@/lib/auth";

export function TopBar() {
  const { resolvedTheme, setTheme } = useTheme();
  const { user, demoLogin, logout } = useAuth();
  const router = useRouter();
  const firstName = user?.display_name.split(" ")[0] ?? "…";
  const [searchOpen, setSearchOpen] = useState(false);
  useCommandPaletteHotkey(setSearchOpen);

  return (
    <header className="bg-background/85 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 backdrop-blur">
      <MobileNav />
      <Suspense>
        <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
        <AssistantPanel />
      </Suspense>
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-keyshortcuts="Meta+K Control+K"
        className="bg-card text-muted-foreground hover:border-ring/40 flex h-9 w-full max-w-sm items-center gap-2 rounded-md border px-3 text-sm"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="flex-1 truncate text-left">
          <span className="hidden sm:inline">Search segments, metrics, brands…</span>
          <span className="sm:hidden">Search</span>
        </span>
        <kbd className="bg-muted hidden rounded border px-1.5 font-mono text-[11px] sm:inline">⌘K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => openAssistant()}>
          <Sparkles /> <span className="hidden lg:inline">Ask AI</span>
        </Button>
        <Suspense>
          <ReportActions />
        </Suspense>

        <Separator orientation="vertical" className="mx-1 !h-6" />

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Toggle light or dark mode"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <Sun className="hidden dark:block" />
          <Moon className="dark:hidden" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="User profile and demo role"
              className="hover:bg-accent focus-visible:ring-ring/50 flex items-center gap-2 rounded-md p-1 focus-visible:ring-[3px] focus-visible:outline-none"
            >
              <Avatar>
                <AvatarFallback>{firstName.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <span className="hidden text-left leading-tight xl:block">
                <span className="block text-sm font-medium">{firstName}</span>
                <span className="text-muted-foreground block text-[11px]">{user?.role_label ?? ""}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel>Demo role switcher</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={user?.role}
              onValueChange={async (v) => {
                try {
                  const u = await demoLogin(v as RoleKey);
                  const r = DEMO_ROLES.find((x) => x.key === v)!;
                  toast.success(`Now signed in as ${u.role_label}`, { description: r.summary });
                } catch {
                  toast.error("Could not switch roles", { description: "Is the API running?" });
                }
              }}
            >
              {DEMO_ROLES.map((r) => (
                <DropdownMenuRadioItem key={r.key} value={r.key} className="items-start">
                  <span className="flex flex-col">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-muted-foreground text-xs">{r.summary}</span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                logout();
                router.replace("/login");
              }}
            >
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
