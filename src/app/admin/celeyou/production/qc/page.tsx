import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { QualityControlClient } from "@/components/celeyou-production/qc-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionQcPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin");
  return <QualityControlClient />;
}
