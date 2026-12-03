import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { WorkstationClient } from "@/components/celeyou-production/workstation-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionWorkstationPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) {
    redirect("/admin");
  }

  return <WorkstationClient />;
}
