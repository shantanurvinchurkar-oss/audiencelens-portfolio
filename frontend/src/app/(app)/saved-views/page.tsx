import { SavedViewsView } from "@/components/library/saved-views-view";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Saved Views" };

export default function Page() {
  return (
    <>
      <PageHeader title="Saved Views" description="Report tabs and segments you bookmarked. Only you can see them." />
      <SavedViewsView />
    </>
  );
}
