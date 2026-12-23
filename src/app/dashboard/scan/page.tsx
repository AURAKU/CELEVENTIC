import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { UniversalScannerClient } from "@/components/ecosystem/universal-scanner-client";

export const dynamic = "force-dynamic";

export default async function UniversalScanPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/dashboard/scan");
  }
  return <UniversalScannerClient />;
}
