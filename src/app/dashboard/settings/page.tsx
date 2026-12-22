import { SettingsHubClient } from "@/components/settings/settings-hub-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.set_page_title");
}

export default function SettingsPage() {
  return <SettingsHubClient />;
}
