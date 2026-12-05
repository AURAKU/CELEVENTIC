import { redirect } from "next/navigation";
import { Permission } from "@/lib/rbac/types";
import { requireProductionPermission } from "@/lib/require-admin";
import { PrintStudioClient } from "@/components/celeyou-production/print-studio-client";

export const dynamic = "force-dynamic";

export default async function CeleYouProductionPrintPage() {
  const session = await requireProductionPermission(Permission.PRODUCTION_VIEW);
  if (!session) redirect("/admin");
  return <PrintStudioClient />;
}
