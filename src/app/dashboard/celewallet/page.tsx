import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { resolveCelePayDashboardPath } from "@/lib/fintech/celepay-wallet";

export const dynamic = "force-dynamic";

/**
 * Legacy CeleWallet entry. The wallet UI lives on the CelePay dashboard.
 */
export default async function CeleWalletLegacyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const target = resolveCelePayDashboardPath("/dashboard/celewallet", params);
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(target)}`);
  }
  redirect(target);
}
