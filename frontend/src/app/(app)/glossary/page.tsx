import type { Metadata } from "next";

import { GlossaryList } from "@/components/glossary-list";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Metric Glossary" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Metric Glossary"
        description="Every metric in AudienceLens, with its formula and denominator. The reference population is all consumers unless stated."
      />
      <GlossaryList />
    </>
  );
}
