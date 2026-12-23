import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { AdminCelePalmClient } from "./admin-celepalm-client";

export const dynamic = "force-dynamic";

export default async function AdminCelePalmPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");
  return <AdminCelePalmClient />;
}
