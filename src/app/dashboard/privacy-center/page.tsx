import { PrivacyCenterClient } from "./privacy-center-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("privacy.title");
}

export default function PrivacyCenterPage() {
  return <PrivacyCenterClient />;
}
