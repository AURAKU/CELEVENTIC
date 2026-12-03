import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { WarrantyClient } from "@/components/celeyou-production/warranty-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionWarrantyPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin");
  return <WarrantyClient />;
}
