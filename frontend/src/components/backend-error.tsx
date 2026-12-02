import { ServerCrash } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";

export function BackendError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      icon={ServerCrash}
      title="Can't reach the AudienceLens API"
      description={`The frontend expects the backend at ${API_BASE_URL}. Start it with "make dev" (or "make api"), then retry.`}
      action={
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      }
    />
  );
}
