import { formatCompact, formatExact, formatPercent } from "@/lib/format";

export function formatValue(value: number | string | null | undefined, format: string): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  switch (format) {
    case "count":
      return formatCompact(value);
    case "integer":
      return formatExact(value);
    case "percent":
      return formatPercent(value);
    case "currency":
      return value >= 1000 ? `$${formatCompact(value)}` : `$${Math.round(value)}`;
    case "score":
      return value.toFixed(1);
    default:
      return String(value);
  }
}
