"use client";

import { BackendError } from "@/components/backend-error";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGlossary } from "@/lib/queries";
import { useScrollToHash } from "@/lib/use-scroll-to-hash";

export function GlossaryList() {
  const q = useGlossary();
  useScrollToHash(!!q.data);
  if (q.isError) return <BackendError onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-96 w-full" />;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {q.data.map((g) => (
        <Card key={g.key} id={g.key} className="target:ring-primary scroll-mt-20 gap-2 p-5 target:ring-2">
          <h2 className="font-semibold">{g.name}</h2>
          <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Formula</dt>
            <dd className="font-mono text-[13px]">{g.formula}</dd>
            <dt className="text-muted-foreground">Denominator</dt>
            <dd>{g.denominator}</dd>
            <dt className="text-muted-foreground">Notes</dt>
            <dd className="text-muted-foreground">{g.notes}</dd>
          </dl>
        </Card>
      ))}
    </div>
  );
}
