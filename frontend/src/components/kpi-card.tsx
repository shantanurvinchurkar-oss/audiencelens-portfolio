import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  loading,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  loading?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("gap-2 p-5", className)}>
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <span className="text-[28px] leading-none font-semibold tracking-tight">{value}</span>
      )}
      {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
    </Card>
  );
}
