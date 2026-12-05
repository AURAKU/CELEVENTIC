import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { ProductionCommandCenterClient } from "@/components/celeyou-production/command-center-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionHubPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin?error=forbidden");
  return <ProductionCommandCenterClient />;
}
