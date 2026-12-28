import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { AdminCeleMarketClient } from "@/components/admin/admin-celemarket-client";

export const dynamic = "force-dynamic";

export default async function AdminCeleMarketPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");
  return <AdminCeleMarketClient />;
}
