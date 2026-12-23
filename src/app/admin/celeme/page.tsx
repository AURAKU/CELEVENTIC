import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { AdminCeleMeClient } from "./admin-celeme-client";

export const dynamic = "force-dynamic";

export default async function AdminCeleMePage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");
  return <AdminCeleMeClient />;
}
