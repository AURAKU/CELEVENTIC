import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CeleWalletClient } from "@/components/celewallet/celewallet-client";
import {
  CELEPAY_PRODUCT_NAME,
  celepayCopy,
} from "@/lib/fintech/celepay-wallet";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";

export const dynamic = "force-dynamic";

/**
 * CelePay dashboard. The wallet on this page is the existing ledger client.
 * Live collections stay fail-closed. This page does not invent a balance.
 */
export default async function CelePayPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepay");

  const { locale } = await getSafeServerI18nState();
  const product = CELEPAY_PRODUCT_NAME;
  const sandboxQr = isEcosystemFeatureEnabled("sandboxPaymentQr");
  const livePay = isEcosystemFeatureEnabled("liveMerchantCollections");

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">
          {celepayCopy("walletProductLabel", locale, { product })}
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{product}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {celepayCopy("dashboardIntro", locale, { product })}
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          <li>
            {celepayCopy("sandboxQrStatus", locale, {
              state: sandboxQr ? celepayCopy("sandboxQrOn", locale) : celepayCopy("flagOff", locale),
            })}
          </li>
          <li>
            {celepayCopy("liveCollectionsStatus", locale, {
              product,
              state: livePay ? celepayCopy("liveUnexpected", locale) : celepayCopy("failClosed", locale),
            })}
          </li>
          <li>{celepayCopy("phaseNote", locale)}</li>
        </ul>
        <div className="pt-3">
          <Link
            href="/dashboard/scan"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
          >
            {celepayCopy("openScan", locale)}
          </Link>
        </div>
      </header>
      <CeleWalletClient
        userId={session.user.id}
        userName={session.user.name ?? "Celeventic Member"}
      />
    </div>
  );
}
