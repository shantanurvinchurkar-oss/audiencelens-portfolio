"use client";

import {
  Bookmark,
  CornerDownLeft,
  FileChartColumn,
  LayoutGrid,
  ListChecks,
  Search,
  ShoppingBag,
  Sigma,
  Users,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { IndexBadge } from "@/components/index-badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { colorVar } from "@/lib/colors";
import { type SearchKind, type SearchResult, useDatasetSummary, useSearch } from "@/lib/queries";
import { cn } from "@/lib/utils";

const KIND: Record<SearchKind, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  report: { label: "Reports", Icon: FileChartColumn },
  segment: { label: "Segments", Icon: Users },
  behavior: { label: "Behaviors", Icon: ListChecks },
  brand: { label: "Brands", Icon: ShoppingBag },
  metric: { label: "Metrics", Icon: Sigma },
  widget: { label: "Widgets", Icon: LayoutGrid },
};
const ORDER: SearchKind[] = ["report", "segment", "behavior", "brand", "metric", "widget"];

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Open with Cmd/Ctrl+K. Arrow keys move, Enter opens, Esc closes. */
export function useCommandPaletteHotkey(setOpen: (fn: (o: boolean) => boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="palette-help">
        {/* Content unmounts when closed, so every open starts fresh. */}
        <PaletteBody onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const summary = useDatasetSummary();
  const urlSegment = params.get("segment");
  const [q, setQ] = useState("");
  const [rawActive, setActive] = useState(0);
  // Opened from a segment's page: start with that segment as the index context.
  const [segment, setSegment] = useState<string>(urlSegment && urlSegment !== "total" ? urlSegment : "");
  const [band, setBand] = useState<"" | "over" | "under">("");
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // After changing a filter, return focus to the search box so arrow keys and Enter keep working.
  const refocus = () => requestAnimationFrame(() => inputRef.current?.focus());

  const query = useDebounced(q.trim(), 120);
  const pathname = usePathname();
  const currentReport = pathname.startsWith("/reports/") ? pathname.split("/")[2] : null;
  const search = useSearch(query, segment || null, segment && band ? band : null, currentReport, true);
  const results = useMemo(() => {
    const rs = search.data?.results ?? [];
    return ORDER.flatMap((k) => rs.filter((r) => r.kind === k));
  }, [search.data]);
  const active = Math.max(0, Math.min(rawActive, results.length - 1));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (r: SearchResult) => {
    onClose();
    router.push(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(Math.min(active + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(Math.max(active - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    }
  };

  return (
    <>
      <DialogTitle className="sr-only">Search</DialogTitle>
      <DialogDescription id="palette-help" className="sr-only">
        Search reports, segments, behaviors, brands, metrics, and widgets. Use the arrow keys to move and Enter to open.
      </DialogDescription>
      <div className="flex items-center gap-2 border-b px-4">
        <Search className="text-muted-foreground size-4" aria-hidden="true" />
        <input
          ref={inputRef}
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search segments, metrics, brands…"
          className="h-12 flex-1 bg-transparent text-sm outline-none"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `palette-${active}` : undefined}
          aria-label="Search"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs">
        <label className="text-muted-foreground flex items-center gap-1.5">
          Index for
          <select
            value={segment}
            onChange={(e) => {
              setSegment(e.target.value);
              setActive(0);
              refocus();
            }}
            className="bg-card text-foreground h-7 rounded border px-1.5"
            aria-label="Show behavior indexes for a segment"
          >
            <option value="">No segment</option>
            {summary.data?.segments.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        {(["over", "under"] as const).map((b) => (
          <button
            key={b}
            type="button"
            disabled={!segment}
            aria-pressed={band === b}
            onClick={() => {
              setBand(band === b ? "" : b);
              setActive(0);
              refocus();
            }}
            className={cn(
              "rounded-full border px-2.5 py-0.5 font-medium disabled:opacity-40",
              band === b ? "bg-primary text-primary-foreground border-primary" : "text-muted-foreground",
            )}
          >
            {b === "over" ? "Over-indexing (130+)" : "Under-indexing (<80)"}
          </button>
        ))}
      </div>
      <ul
        id="palette-results"
        ref={listRef}
        role="listbox"
        aria-label="Results"
        className="max-h-[50vh] overflow-y-auto p-1.5"
      >
        {results.length === 0 && (
          <li className="text-muted-foreground px-3 py-8 text-center text-sm">
            {search.isFetching ? "Searching…" : query ? "No matches. Try fewer words." : "Type to search."}
          </li>
        )}
        {results.map((r, i) => {
          const header = i === 0 || results[i - 1].kind !== r.kind ? KIND[r.kind].label : null;
          const { Icon } = KIND[r.kind];
          return (
            <li key={`${r.kind}:${r.id}`} role="presentation">
              {header && (
                <div className="text-muted-foreground px-2.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide uppercase">
                  {header}
                </div>
              )}
              <div
                id={`palette-${i}`}
                role="option"
                aria-selected={i === active}
                data-index={i}
                onMouseMove={() => setActive(i)}
                onClick={() => go(r)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm",
                  i === active && "bg-accent text-accent-foreground",
                )}
              >
                {r.color ? (
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: colorVar(r.color) }} />
                ) : (
                  <Icon className="text-muted-foreground size-4 shrink-0" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{r.label}</span>
                  <span className="text-muted-foreground block truncate text-xs">{r.detail}</span>
                </span>
                {r.index !== undefined && r.index !== null && <IndexBadge value={r.index} />}
                {i === active && <CornerDownLeft className="text-muted-foreground size-3.5" aria-hidden="true" />}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="text-muted-foreground flex items-center gap-3 border-t px-4 py-2 text-[11px]">
        <span>↑↓ move</span>
        <span>Enter open</span>
        <span>Esc close</span>
        <span className="ml-auto flex items-center gap-1">
          <Bookmark className="size-3" /> Metric definitions open the glossary
        </span>
      </div>
    </>
  );
}
