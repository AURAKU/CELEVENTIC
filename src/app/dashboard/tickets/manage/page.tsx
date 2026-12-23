import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { TicketingStudioClient } from "@/components/dashboard/ticketing-studio-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

/**
 * Organizer ticketing management (classes, sales, promos, admission stats).
 * Separate from the primary template catalogue at /dashboard/tickets.
 */
export default async function TicketsManagePage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/dashboard/tickets/manage");
  }

  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B8A83]">
            {t("dashboard.tickets_manage_kicker")}
          </p>
          <h1 className="page-heading">{t("dashboard.tickets_manage_title")}</h1>
          <p className="page-subtitle">
            {t("dashboard.tickets_manage_lede")}
          </p>
        </div>
        <Link
          href="/dashboard/tickets"
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {t("dashboard.tickets_manage_catalogue")}
        </Link>
      </div>
      <TicketingStudioClient />
    </div>
  );
}
