import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { CeleYouHardwareAdminClient } from "@/components/celeyou-hardware/admin-commerce-client";

export const dynamic = "force-dynamic";

export default async function AdminCeleYouCommercePage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin?error=forbidden");
  return <CeleYouHardwareAdminClient />;
}
