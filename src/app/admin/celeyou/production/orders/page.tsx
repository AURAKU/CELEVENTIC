import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { OrdersBatchesClient } from "@/components/celeyou-production/orders-batches-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionOrdersPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin");
  return <OrdersBatchesClient />;
}
