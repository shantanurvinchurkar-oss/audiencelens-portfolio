import { Calculator } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Narrative, WidgetProps } from "@/widgets/types";

export function NarrativeWidget({ data }: WidgetProps<Narrative>) {
  return (
    <div className="space-y-3">
      <Badge variant="outline" className="gap-1">
        <Calculator /> Calculated facts
      </Badge>
      <ul className="space-y-2 text-sm leading-relaxed">
        {data.bullets.map((b) => (
          <li key={b} className="flex gap-2">
            <span className="bg-primary mt-2 size-1.5 shrink-0 rounded-full" aria-hidden="true" />
            {b}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">{data.note}</p>
    </div>
  );
}
