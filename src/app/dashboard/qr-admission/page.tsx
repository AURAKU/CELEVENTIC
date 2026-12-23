import { QrAdmissionClient } from "./qr-admission-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export async function generateMetadata() {
  return dashboardPageMetadata("qr_admission.title", "qr_admission.description");
}

export default function QrAdmissionPage() {
  return <QrAdmissionClient />;
}
