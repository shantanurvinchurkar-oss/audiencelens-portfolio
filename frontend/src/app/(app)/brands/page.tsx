import { BrandsView } from "@/components/library/brands-view";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Brands" };

export default function Page() {
  return (
    <>
      <PageHeader title="Brands" description="Fictional brands and how strongly each segment buys them." />
      <BrandsView />
    </>
  );
}
