import { OrganizerQuotesClient } from "./organizer-quotes-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.quote_title", "dashboard.quote_lede");
}

export default function OrganizerQuotesPage() {
  return <OrganizerQuotesClient />;
}
