import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import {
  CELEBUSINESS_MARKETPLACE_PATH,
  CELEBUSINESS_OPERATIONS_PATH,
  CELEBUSINESS_PRODUCT_NAME,
  celebusinessCopy,
} from "@/lib/ecosystem/celebusiness";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";

export const dynamic = "force-dynamic";

/**
 * CeleBusiness dashboard. Merchant work stays on the existing vendor portal.
 * This page does not create invoices, payroll, or a payment collection.
 */
export default async function CeleBusinessPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celebusiness")}`);
  }

  const { locale } = await getSafeServerI18nState();
  const preview = isEcosystemFeatureEnabled("celeBusinessPreview");

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">Vendor operations</p>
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
      </header>
    </div>
  );
}
