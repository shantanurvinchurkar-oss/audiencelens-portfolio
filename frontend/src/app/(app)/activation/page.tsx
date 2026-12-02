import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { ActivationView } from "@/components/workflow/activation-view";

export const metadata: Metadata = { title: "Activation" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Activation"
        description="Send segments to simulated marketing destinations and track each send."
      />
      <ActivationView />
    </>
  );
}
