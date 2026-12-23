import { EventsClient } from "./events-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.events_title");
}

export default function EventsPage() {
  return <EventsClient />;
}
