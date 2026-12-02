"use client";

import { ArrowDown, ArrowUp, Check, PencilLine, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useEditMode } from "@/lib/edit-mode";
import { useWidgets } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { SPAN_OPTIONS, type Span, moveWithinSection, useWidgetEditor, useWidgetLibrary } from "@/lib/workflow";
import { RenderWidget, spanClass } from "@/widgets/registry";
import type { WidgetConfig, WidgetContext } from "@/widgets/types";

type Tab = "overview" | "persona";

const fail = (e: unknown) =>
  toast.error("Change not saved", { description: e instanceof ApiError ? e.message : String(e) });

function EditToolbar({ widget, slug, tab }: { widget: WidgetConfig; slug: string; tab: Tab }) {
  const all = useWidgets(slug, tab).data ?? [];
  const ed = useWidgetEditor(slug, tab);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(widget.title);
  const up = moveWithinSection(all, widget.id, -1);
  const down = moveWithinSection(all, widget.id, 1);
  const saveTitle = () => {
    const t = title.trim();
    setRenaming(false);
    if (t && t !== widget.title) ed.update.mutate({ id: widget.id, title: t }, { onError: fail });
  };

  return (
    <div className="bg-muted/70 mb-2 flex flex-wrap items-center justify-end gap-0.5 rounded-md border border-dashed px-1.5 py-1 text-xs">
      {renaming ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            saveTitle();
          }}
        >
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            aria-label="Widget title"
            className="h-7 text-xs"
          />
          <Button type="submit" size="icon-sm" variant="ghost" aria-label="Save title">
            <Check />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Cancel rename"
            onClick={() => {
              setTitle(widget.title);
              setRenaming(false);
            }}
          >
            <X />
          </Button>
        </form>
      ) : (
        <>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Move ${widget.title} up`}
            disabled={!up}
            onClick={() => up && ed.reorder.mutate(up, { onError: fail })}
          >
            <ArrowUp />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Move ${widget.title} down`}
            disabled={!down}
            onClick={() => down && ed.reorder.mutate(down, { onError: fail })}
          >
            <ArrowDown />
          </Button>
          <select
            aria-label={`Width of ${widget.title}`}
            className="bg-card h-7 rounded border px-1"
            value={widget.config.span ?? ""}
            onChange={(e) => ed.update.mutate({ id: widget.id, span: e.target.value as Span }, { onError: fail })}
          >
            {!widget.config.span && <option value="">Default</option>}
            {SPAN_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Rename ${widget.title}`}
            onClick={() => setRenaming(true)}
          >
            <PencilLine />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Remove ${widget.title}`}
            onClick={() =>
              ed.remove.mutate(widget.id, {
                onError: fail,
                onSuccess: () => toast(`Removed "${widget.title}"`, { description: "Add it back from Add widget." }),
              })
            }
          >
            <Trash2 />
          </Button>
        </>
      )}
    </div>
  );
}

function AddWidget({ slug, tab, section }: { slug: string; tab: Tab; section?: string }) {
  const [open, setOpen] = useState(false);
  const lib = useWidgetLibrary(slug, tab, open);
  const ed = useWidgetEditor(slug, tab);
  const items = (lib.data ?? []).filter((w) => section === undefined || w.section === section);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:border-primary hover:text-foreground col-span-12 flex h-14 items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm"
        >
          <Plus className="size-4" /> Add widget
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-80 w-80 overflow-y-auto">
        <DropdownMenuLabel>Widget library</DropdownMenuLabel>
        {lib.isLoading && <p className="text-muted-foreground px-2 py-1.5 text-sm">Loading…</p>}
        {items.map((w) => (
          <DropdownMenuItem
            key={w.widget_key}
            className="flex-col items-start gap-0"
            onSelect={() =>
              ed.add.mutate(
                { widget_key: w.widget_key, section },
                { onError: fail, onSuccess: () => toast.success(`Added "${w.title}"`) },
              )
            }
          >
            <span className="font-medium">{w.title}</span>
            <span className="text-muted-foreground text-xs">{w.widget_type.replace("_", " ")}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Lays out saved widgets on a 12-column grid and wires each to the shared tab payload.
 *  In edit mode (editors only) each widget gets move, resize, rename, and remove controls. */
export function WidgetGrid({
  widgets,
  payload,
  isLoading,
  error,
  onRetry,
  context,
  tab,
  section,
}: {
  widgets: WidgetConfig[];
  payload: unknown;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  context: WidgetContext;
  tab: Tab;
  section?: string;
}) {
  const { editMode } = useEditMode();
  const { can } = useAuth();
  const editing = editMode && can("edit_reports");
  const state = error ? "error" : isLoading ? "loading" : "ready";
  const message = error instanceof ApiError ? error.message : error ? String(error) : undefined;
  const slug = context.reportSlug;
  return (
    <div className="grid grid-cols-12 gap-4">
      {widgets.map((w) => {
        const rendered = (
          <RenderWidget
            key={w.widget_key}
            widget={w}
            payload={payload}
            state={state}
            error={message}
            onRetry={onRetry}
            context={context}
          />
        );
        if (!editing) return rendered;
        return (
          <div key={w.id} className={cn(spanClass(w), "border-primary/40 rounded-xl border-2 border-dashed p-1.5")}>
            <EditToolbar widget={w} slug={slug} tab={tab} />
            {rendered}
          </div>
        );
      })}
      {editing && <AddWidget slug={slug} tab={tab} section={section} />}
    </div>
  );
}
