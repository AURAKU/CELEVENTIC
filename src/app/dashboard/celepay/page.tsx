import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CelePayDraftsPanel } from "@/components/celepay/celepay-drafts-panel";
import { CeleWalletClient } from "@/components/celewallet/celewallet-client";
import {
  CELEPAY_PRODUCT_NAME,
  celepayCopy,
} from "@/lib/fintech/celepay-wallet";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { createPrismaCelePayIntentRepository } from "@/services/celepay/intent.repository";
import { listCelePayIntents, type CelePayIntentRecord } from "@/services/celepay/intent.service";

export const dynamic = "force-dynamic";

function draftAmountLabel(intent: CelePayIntentRecord, locale: string): string {
  if (intent.amountMinor == null) return celepayCopy("draftAmountUnset", locale);
  return celepayCopy("draftAmount", locale, {
    amount: (intent.amountMinor / 100).toFixed(2),
    currency: intent.currency,
  });
}

/**
 * CelePay dashboard. The wallet on this page is the existing ledger client.
 * Draft intents listed here are not payments. Live collections stay fail-closed.
 * This page does not invent a balance and does not move money.
 */
export default async function CelePayPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepay");

  const { locale } = await getSafeServerI18nState();
  const product = CELEPAY_PRODUCT_NAME;
  const sandboxQr = isEcosystemFeatureEnabled("sandboxPaymentQr");
  const livePay = isEcosystemFeatureEnabled("liveMerchantCollections");
  const { page: requestedPage } = await searchParams;
  const listed = await listCelePayIntents(session.user.id, createPrismaCelePayIntentRepository(), {
    page: requestedPage,
    status: "DRAFT",
  });
  const drafts = listed.intents
    .filter((intent) => intent.status === "DRAFT")
    .map((intent) => ({
      id: intent.id,
      namespace: intent.namespace,
      statusLabel: celepayCopy("draftStatus", locale),
      amountLabel: draftAmountLabel(intent, locale),
      recipientLabel: celepayCopy("draftRecipient", locale, { recipient: intent.recipientUserId }),
      expiresLabel: celepayCopy("draftExpires", locale, { expires: intent.expiresAt }),
    }));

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
      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {celepayCopy("draftsHeading", locale)}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{celepayCopy("draftsNoMoney", locale)}</p>
        {listed.total === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{celepayCopy("draftsEmpty", locale)}</p>
        ) : drafts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{celepayCopy("draftsPageEmpty", locale)}</p>
        ) : (
          <div className="mt-3">
            <CelePayDraftsPanel
              drafts={drafts}
              labels={{
                cancel: celepayCopy("draftCancel", locale),
                failed: celepayCopy("draftCancelFailed", locale),
              }}
            />
          </div>
        )}
        {listed.pages > 1 ? (
          <p className="mt-3 flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <span>
              Page {listed.page} of {listed.pages}
            </span>
            {listed.page > 1 ? (
              <Link className="font-semibold text-[#0B8A83]" href={`/dashboard/celepay?page=${listed.page - 1}`}>
                Previous
              </Link>
            ) : null}
            {listed.page < listed.pages ? (
              <Link className="font-semibold text-[#0B8A83]" href={`/dashboard/celepay?page=${listed.page + 1}`}>
                Next
              </Link>
            ) : null}
          </p>
        ) : null}
      </section>
      <CeleWalletClient
        userId={session.user.id}
        userName={session.user.name ?? "Celeventic Member"}
      />
    </div>
  );
}
