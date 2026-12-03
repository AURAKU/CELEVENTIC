import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { WorkstationsClient } from "@/components/celeyou-production/workstations-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionWorkstationsPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    redirect("/admin");
  }

  return <WorkstationsClient />;
}
