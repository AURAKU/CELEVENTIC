import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { ProductionAuditClient } from "@/components/celeyou-production/audit-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionAuditPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_AUDIT_VIEW);
  if (!session) redirect("/admin?error=forbidden");
  return <ProductionAuditClient />;
}
