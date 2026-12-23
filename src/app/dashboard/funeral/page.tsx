import { Suspense } from "react";
import { FuneralPortalClient } from "./funeral-portal-client";
import { dashboardPageCopy } from "@/lib/i18n/dashboard-metadata";

export default async function FuneralOSPage() {
  const loading = await dashboardPageCopy("dashboard.funeral_loading");
  return (
    <Suspense fallback={<p className="text-slate-500 py-12 text-center">{loading}</p>}>
      <FuneralPortalClient />
    </Suspense>
  );
}
