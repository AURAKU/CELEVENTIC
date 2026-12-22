import { QrHubClient } from "./qr-hub-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.qrh_title", "dashboard.qrh_lede");
}

export default function QrHubPage() {
  return <QrHubClient />;
}
