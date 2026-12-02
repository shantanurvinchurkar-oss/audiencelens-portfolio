"use client";

import { Bookmark, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { useSavedViewActions, useSavedViews } from "@/lib/library";

export function SavedViewsView() {
  const q = useSavedViews();
  const { remove } = useSavedViewActions();
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (!q.data?.length)
    return (
      <EmptyState
        icon={Bookmark}
        title="No saved views yet"
        description="On any report, choose a tab and segment, then click Save view. Saved views are private to you."
      />
    );
  return (
    <ul className="divide-y rounded-xl border">
      {q.data.map((v) => (
        <li key={v.id} className="flex items-center gap-3 px-4 py-3">
          <Bookmark className="text-primary size-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <Link href={v.path} className="font-medium hover:underline">
              {v.name}
            </Link>
            <p className="text-muted-foreground truncate text-xs">
              Saved {formatDate(v.created_at)} · {v.path}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${v.name}`}
            onClick={() => remove.mutate(v.id, { onSuccess: () => toast(`Deleted "${v.name}"`) })}
          >
            <Trash2 />
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function SaveViewButton({ defaultName }: { defaultName: string }) {
  const { save } = useSavedViewActions();
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={save.isPending}
      onClick={() => {
        const path = window.location.pathname + window.location.search;
        save.mutate(
          { name: defaultName, path },
          {
            onSuccess: (v) =>
              toast.success("View saved", {
                description: v.name,
                action: { label: "Open Saved Views", onClick: () => router.push("/saved-views") },
              }),
            onError: (e) => toast.error("Not saved", { description: String(e instanceof Error ? e.message : e) }),
          },
        );
      }}
    >
      <Bookmark /> Save view
    </Button>
  );
}
