import type { Metadata } from "next";
import { Suspense } from "react";

import { OverlapView } from "@/components/overlap/overlap-view";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Audience Overlap" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Audience Overlap"
        description="How many consumers segments share, counted from consumer IDs. Consumers can be in several segments."
      />
      <Suspense>
        <OverlapView />
      </Suspense>
    </>
  );
}
