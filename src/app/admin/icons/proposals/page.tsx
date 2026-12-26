import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/require-admin";
import { IconProposalReview } from "@/components/icons/icon-proposal-review";

export const dynamic = "force-dynamic";

export default async function AdminIconProposalsPage() {
  const session = await requireAdminSession();
  if (!session?.user?.id) redirect("/dashboard?error=admin_forbidden");

  return <IconProposalReview />;
}
