import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { AdminCommercialReadinessClient } from "./admin-commercial-readiness-client";

export const dynamic = "force-dynamic";

export default async function AdminCommercialReadinessPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");
  return <AdminCommercialReadinessClient />;
}
