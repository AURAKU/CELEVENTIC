import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { CelePayDraftsPanel } from "@/components/celepay/celepay-drafts-panel";
import { CelePayPayablePanel } from "@/components/celepay/celepay-payable-panel";
import { CeleWalletClient } from "@/components/celewallet/celewallet-client";
import { CelePocketContextDock } from "@/components/celepocket/celepocket-context-dock";
import {
  CELEPAY_PRODUCT_NAME,
  celepayCopy,
} from "@/lib/fintech/celepay-wallet";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { createPrismaCelePayIntentRepository } from "@/services/celepay/intent.repository";
import {
  listCelePayIntents,
  listCelePayPayableIntents,
  type CelePayIntentRecord,
} from "@/services/celepay/intent.service";

export const dynamic = "force-dynamic";

function draftAmountLabel(intent: CelePayIntentRecord, locale: string): string {
  if (intent.amountMinor == null) return celepayCopy("draftAmountUnset", locale);
  return celepayCopy("draftAmount", locale, {
    amount: (intent.amountMinor / 100).toFixed(2),
    currency: intent.currency,
  });
}

/**
 * CelePay dashboard — balance, send/receive, scan, and payment drafts.
 * Live deposits/withdrawals remain gated in the wallet client; this page does not invent a balance.
 */
export default async function CelePayPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string; qr?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepay");

  const { locale } = await getSafeServerI18nState();
  const product = CELEPAY_PRODUCT_NAME;
  const { page: requestedPage, action, qr } = await searchParams;
  const listed = await listCelePayIntents(session.user.id, createPrismaCelePayIntentRepository(), {
    page: requestedPage,
    status: "DRAFT",
  });
  const payable = await listCelePayPayableIntents(session.user.id, createPrismaCelePayIntentRepository(), {
    page: 1,
  });
  const payableRows = payable.intents.map((intent) => ({
    id: intent.id,
    namespace: intent.namespace,
    amountLabel: draftAmountLabel(intent, locale),
    ownerLabel: celepayCopy("payableOwner", locale, { owner: intent.ownerUserId }),
    expiresLabel: celepayCopy("draftExpires", locale, { expires: intent.expiresAt }),
  }));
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
      <header className="celepay-rise relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-slate-950 via-[#0a3d3a] to-[#0B8A83] px-5 py-6 text-white shadow-[0_20px_50px_rgba(15,23,42,0.22)] sm:px-7 sm:py-7">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#E8C27A]/15 blur-3xl"
          aria-hidden="true"
        />
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E8C27A]">
          {celepayCopy("walletProductLabel", locale, { product })}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{product}</h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/80 sm:text-[15px]">
          {celepayCopy("dashboardIntro", locale)}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link
            href="/dashboard/scan"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-950 hover:bg-[#f6efe2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C27A]/60"
          >
            {celepayCopy("openScan", locale)}
          </Link>
          <Link
            href="/dashboard/celepay?action=receive"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {celepayCopy("openReceive", locale)}
          </Link>
          <Link
            href="/dashboard/celepay?action=send"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {celepayCopy("openSend", locale)}
          </Link>
          <Link
            href="/dashboard/celepay?action=add#celepay-add-money"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {celepayCopy("openAddMoney", locale)}
          </Link>
        </div>
      </header>

      <CeleWalletClient
        userId={session.user.id}
        userName={session.user.name ?? "Celeventic Member"}
        initialAction={action}
        initialRecipient={qr ?? null}
      />

      <section className="celepay-rise-delay space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {celepayCopy("draftsHeading", locale)}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {celepayCopy("draftsNoMoney", locale)}
            </p>
          </div>
          {listed.total > 0 ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {listed.total}
            </span>
          ) : null}
        </div>
        {listed.total === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
            {celepayCopy("draftsEmpty", locale)}
          </p>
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
              {celepayCopy("pageOf", locale, { page: listed.page, pages: listed.pages })}
            </span>
            {listed.page > 1 ? (
              <Link className="font-semibold text-[#0B8A83]" href={`/dashboard/celepay?page=${listed.page - 1}`}>
                {celepayCopy("pagePrevious", locale)}
              </Link>
            ) : null}
            {listed.page < listed.pages ? (
              <Link className="font-semibold text-[#0B8A83]" href={`/dashboard/celepay?page=${listed.page + 1}`}>
                {celepayCopy("pageNext", locale)}
              </Link>
            ) : null}
          </p>
        ) : null}
      </section>

      <section className="celepay-rise-delay space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
        <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          {celepayCopy("payableHeading", locale)}
        </h2>
        {payableRows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
            {celepayCopy("payableEmpty", locale)}
          </p>
        ) : (
          <CelePayPayablePanel
            items={payableRows}
            labels={{
              pin: celepayCopy("payablePin", locale),
              pay: celepayCopy("payablePay", locale),
              failed: celepayCopy("payableFailed", locale),
              sandbox: celepayCopy("payableSandbox", locale),
            }}
          />
        )}
      </section>

      <CelePocketContextDock product="celepay" contextLabel="CelePay" />
    </div>
  );
}
