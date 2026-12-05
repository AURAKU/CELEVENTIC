import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { AdminFinancialCommandClient } from "@/components/celewallet/admin-financial-command-client";

export const dynamic = "force-dynamic";

export default async function AdminCeleWalletPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    redirect("/dashboard?error=admin_forbidden");
  }

  return <AdminFinancialCommandClient currentAdminUserId={session.user.id} />;
}
