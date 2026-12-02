import { PageHeader } from "@/components/page-header";
import { SettingsView } from "@/components/workflow/settings-view";

export const metadata = { title: "Settings" };

export default function Page() {
  return (
    <>
      <PageHeader title="Settings" description="Roles, AI configuration, and simulated integrations." />
      <SettingsView />
    </>
  );
}
