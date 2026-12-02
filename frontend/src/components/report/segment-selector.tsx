"use client";

import { Check, ChevronDown, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ReportListItem } from "@/lib/queries";

export function SegmentSelector({
  report,
  value,
  onChange,
  onPrefetch,
}: {
  report: ReportListItem;
  value: string;
  onChange: (key: string) => void;
  onPrefetch?: (key: string) => void;
}) {
  const current = report.segments.find((s) => s.key === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="min-w-0 justify-between gap-2" aria-label="Choose audience segment">
          {current ? (
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--${current.color})` }} />
          ) : (
            <Users />
          )}
          <span className="truncate">{current ? current.name : "Total audience"}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Audience</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onChange("total")} onFocus={() => onPrefetch?.("total")}>
          <Users /> <span className="flex-1">Total audience</span>
          {value === "total" && <Check />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Segments</DropdownMenuLabel>
        {report.segments.map((s) => (
          <DropdownMenuItem
            key={s.key}
            onSelect={() => onChange(s.key)}
            onFocus={() => onPrefetch?.(s.key)}
            onPointerEnter={() => onPrefetch?.(s.key)}
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--${s.color})` }} />
            <span className="flex-1">{s.name}</span>
            {value === s.key && <Check />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
