import { EventsClient } from "./events-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.events_title");
}

export default function EventsPage() {
  return (
    <div className="space-y-4">
      <AppFamilyNav family="events" />
      <EventsClient />
    </div>
  );
}
