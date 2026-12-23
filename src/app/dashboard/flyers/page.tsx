import { FlyerStudioClient } from "@/components/dashboard/flyer-studio-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.wrap_flyer_title");
}

export default function FlyerStudioPage() {
  return <FlyerStudioClient />;
}
