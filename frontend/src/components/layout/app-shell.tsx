"use client";

import { useState } from "react";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { EditModeContext } from "@/lib/edit-mode";
import { useLocalStorage } from "@/lib/use-local-storage";

const SIDEBAR_KEY = "audiencelens.sidebarCollapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsedFlag, setCollapsedFlag] = useLocalStorage(SIDEBAR_KEY, "0");
  const collapsed = collapsedFlag === "1";
  const [editMode, setEditMode] = useState(false);
  const toggle = () => setCollapsedFlag(collapsed ? "0" : "1");

  return (
    <>
      <a
        href="#main"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <EditModeContext.Provider value={{ editMode, setEditMode }}>
        <div className="flex min-h-svh">
          <AppSidebar collapsed={collapsed} onToggle={toggle} />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8">
              {children}
            </main>
          </div>
        </div>
      </EditModeContext.Provider>
    </>
  );
}
