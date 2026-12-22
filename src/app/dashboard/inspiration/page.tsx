import { InspirationEngineClient } from "./inspiration-engine-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("inspiration.title");
}

export default function InspirationPage() {
  return <InspirationEngineClient />;
}
