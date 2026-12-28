import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { UniversalScannerClient } from "@/components/ecosystem/universal-scanner-client";
import { dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return dashboardPageMetadata("dashboard.wrap_scan_title");
}

export default async function UniversalScanPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/dashboard/scan");
  }
  return (
    <div className="space-y-4">
      <AppFamilyNav family="identity" />
      <UniversalScannerClient />
    </div>
  );
}
