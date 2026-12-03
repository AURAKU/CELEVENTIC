import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { DispatchClient } from "@/components/celeyou-production/dispatch-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionDispatchPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin");
  return <DispatchClient />;
}
