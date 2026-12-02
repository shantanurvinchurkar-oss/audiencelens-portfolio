import { AudienceSize } from "@/components/audience-size";
import { IndexBadge } from "@/components/index-badge";
import type { Kpi, WidgetProps } from "@/widgets/types";
import { formatValue } from "@/widgets/format";

export function KpiWidget({ data }: WidgetProps<Kpi>) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        <span className="text-[28px] leading-none font-semibold tracking-tight">
          {data.format === "count" ? <AudienceSize value={data.value} /> : formatValue(data.value, data.format)}
        </span>
        {data.index !== null && <IndexBadge value={data.index} />}
      </div>
      {data.hint && <span className="text-muted-foreground text-xs">{data.hint}</span>}
    </div>
  );
}
