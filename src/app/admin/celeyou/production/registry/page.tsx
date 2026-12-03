import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { PhysicalCardRegistryClient } from "@/components/celeyou-production/registry-client";

export const dynamic = "force-dynamic";

export default async function CeleYouPhysicalCardRegistryPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin?error=forbidden");
  return <PhysicalCardRegistryClient />;
}
