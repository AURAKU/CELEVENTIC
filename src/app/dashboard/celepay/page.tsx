import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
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
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="celepay-rise overflow-hidden rounded-[1.75rem] bg-gradient-hero px-5 py-7 text-white shadow-[0_24px_60px_rgba(15,23,42,0.18)] sm:px-8 sm:py-9">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E8C27A]/95">
          Celeventic · {celepayCopy("walletProductLabel", locale, { product })}
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">{product}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
          {celepayCopy("dashboardIntro", locale, { product })}
        </p>
        <p className="mt-2 max-w-xl text-sm text-white/65">{celepayCopy("phaseNote", locale)}</p>
        <div className="mt-5">
          <Link
            href="/dashboard/scan"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-[#0f172a] hover:bg-[#f6efe2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C27A]/60"
          >
            {celepayCopy("openScan", locale)}
          </Link>
        </div>
      </header>

      <section className="celepay-rise-delay space-y-3 border-t border-slate-200/80 pt-6 dark:border-slate-800">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {celepayCopy("draftsHeading", locale)}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celepayCopy("draftsNoMoney", locale)}</p>
        {listed.total === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">{celepayCopy("draftsEmpty", locale)}</p>
        ) : drafts.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">{celepayCopy("draftsPageEmpty", locale)}</p>
        ) : (
          <CelePayDraftsPanel
            drafts={drafts}
            labels={{
              cancel: celepayCopy("draftCancel", locale),
              failed: celepayCopy("draftCancelFailed", locale),
            }}
          />
        )}
        {listed.pages > 1 ? (
          <p className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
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
