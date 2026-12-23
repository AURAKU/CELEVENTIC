import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import {
  CELEBUSINESS_MARKETPLACE_PATH,
  CELEBUSINESS_ONBOARDING_PATH,
  CELEBUSINESS_OPERATIONS_PATH,
  CELEBUSINESS_PRODUCT_NAME,
  celebusinessCopy,
} from "@/lib/ecosystem/celebusiness";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";
import { localizeBookingStatus } from "@/lib/dashboard/organizer-chrome-i18n";
import { createPrismaCeleBusinessOperationsRepository } from "@/services/celebusiness/vendor-operations.repository";
import {
  readCeleBusinessOperations,
  type CeleBusinessOperationsRead,
} from "@/services/celebusiness/vendor-operations";

export const dynamic = "force-dynamic";

/**
 * CeleBusiness dashboard. Merchant work stays on the existing vendor portal.
 * The records below are the signed-in vendor's existing services and bookings.
 * This page does not create a vendor, invoices, payroll, or a payment collection.
 */
export default async function CeleBusinessPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celebusiness")}`);
  }

  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);
  const preview = isEcosystemFeatureEnabled("celeBusinessPreview");

  let records: CeleBusinessOperationsRead | null = null;
  let recordsFailed = false;
  try {
    records = await readCeleBusinessOperations(
      session.user.id,
      createPrismaCeleBusinessOperationsRepository()
    );
  } catch {
    recordsFailed = true;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">{t("dashboard.biz_kicker")}</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{CELEBUSINESS_PRODUCT_NAME}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celebusinessCopy("intro", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celebusinessCopy(preview ? "previewOn" : "previewOff", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celebusinessCopy("gated", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celebusinessCopy("merchantOperation", locale)}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={CELEBUSINESS_OPERATIONS_PATH}
            className="inline-flex min-h-11 items-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white"
          >
            {celebusinessCopy("openOperations", locale)}
          </Link>
          <Link
            href={CELEBUSINESS_MARKETPLACE_PATH}
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
          >
            {celebusinessCopy("marketplace", locale)}
          </Link>
        </div>
        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {celebusinessCopy("recordsHeading", locale)}
          </h2>
          {recordsFailed || !records ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {celebusinessCopy("recordsError", locale)}
            </p>
          ) : records.hasVendor ? (
            <div className="mt-2 space-y-3">
              {records.businessName ? (
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{records.businessName}</p>
              ) : null}
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {celebusinessCopy("activeServices", locale)}: {records.activeServiceCount}
              </p>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {celebusinessCopy("bookingsHeading", locale)}
                </h3>
                {records.bookings.length === 0 ? (
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {celebusinessCopy("noBookings", locale)}
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {records.bookings.map((booking) => (
                      <li
                        key={booking.id}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
                      >
                        {booking.label ? (
                          <p className="font-semibold text-slate-900 dark:text-white">{booking.label}</p>
                        ) : null}
                        <p className="text-slate-600 dark:text-slate-300">{localizeBookingStatus(booking.status, t)}</p>
                        <p className="text-xs text-slate-500">{booking.id}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-2 space-y-3">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {celebusinessCopy("noVendor", locale)}
              </p>
              <Link
                href={CELEBUSINESS_ONBOARDING_PATH}
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
              >
                {celebusinessCopy("openOnboarding", locale)}
              </Link>
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
