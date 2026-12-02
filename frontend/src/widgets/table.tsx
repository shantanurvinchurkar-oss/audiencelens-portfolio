"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";

import { IndexBadge } from "@/components/index-badge";
import { formatExact, formatPercent } from "@/lib/format";
import type { BrandRow, WidgetProps } from "@/widgets/types";

type Col = {
  key: keyof BrandRow;
  label: string;
  numeric?: boolean;
  render: (r: BrandRow) => React.ReactNode;
  title?: string;
};

const COLUMNS: Col[] = [
  { key: "brand", label: "Brand", render: (r) => <span className="font-medium">{r.brand ?? r.label}</span> },
  { key: "category", label: "Category", render: (r) => r.category },
  { key: "price_tier", label: "Tier", render: (r) => <span className="capitalize">{r.price_tier ?? "—"}</span> },
  {
    key: "rate",
    label: "Bought",
    numeric: true,
    title: "Share of the audience that bought the brand in the last 12 months",
    render: (r) => formatPercent(r.rate),
  },
  {
    key: "reference_rate",
    label: "All consumers",
    numeric: true,
    render: (r) => formatPercent(r.reference_rate),
  },
  {
    key: "bdi",
    label: "BDI",
    numeric: true,
    title: "Brand Development Index: audience purchase rate ÷ population purchase rate × 100",
    render: (r) => <IndexBadge value={r.bdi ?? r.index} />,
  },
  {
    key: "household_penetration",
    label: "HH penetration",
    numeric: true,
    title: "Households in the audience with at least one buyer ÷ households in the audience",
    render: (r) => formatPercent(r.household_penetration),
  },
  { key: "count", label: "Buyers", numeric: true, render: (r) => formatExact(r.count) },
];

export function TableWidget({ widget, data }: WidgetProps<BrandRow[]>) {
  const [sortKey, setSortKey] = useState<keyof BrandRow>((widget.config.sort as keyof BrandRow) ?? "bdi");
  const [desc, setDesc] = useState(true);
  const rows = [...data].sort((a, b) => {
    const av = a[sortKey] ?? -Infinity;
    const bv = b[sortKey] ?? -Infinity;
    const cmp = typeof av === "string" ? String(av).localeCompare(String(bv)) : (av as number) - (bv as number);
    return desc ? -cmp : cmp;
  });

  return (
    <div className="relative -mx-5 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-muted-foreground border-b text-xs">
            {COLUMNS.map((c) => (
              <th
                key={String(c.key)}
                scope="col"
                aria-sort={sortKey === c.key ? (desc ? "descending" : "ascending") : "none"}
                className={`px-3 py-2 font-medium first:pl-5 last:pr-5 ${c.numeric ? "text-right" : "text-left"}`}
              >
                <button
                  type="button"
                  title={c.title}
                  className="hover:text-foreground inline-flex items-center gap-1"
                  onClick={() => {
                    if (sortKey === c.key) setDesc(!desc);
                    else {
                      setSortKey(c.key);
                      setDesc(true);
                    }
                  }}
                >
                  {c.label}
                  {sortKey === c.key && (desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="hover:bg-muted/50 border-b last:border-0">
              {COLUMNS.map((c) => (
                <td
                  key={String(c.key)}
                  className={`tabular px-3 py-2 whitespace-nowrap first:pl-5 last:pr-5 ${c.numeric ? "text-right" : ""}`}
                >
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
