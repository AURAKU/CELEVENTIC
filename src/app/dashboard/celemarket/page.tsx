import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CeleMarketWorkspaceClient } from "@/components/celemarket/workspace-client";

export const dynamic = "force-dynamic";

export default async function CeleMarketWorkspacePage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celemarket")}`);
  }
  return <CeleMarketWorkspaceClient />;
}
