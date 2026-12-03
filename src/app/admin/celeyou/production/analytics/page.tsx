import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { AnalyticsClient } from "@/components/celeyou-production/analytics-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionAnalyticsPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_ANALYTICS_VIEW);
  if (!session) redirect("/admin");
  return <AnalyticsClient />;
}
