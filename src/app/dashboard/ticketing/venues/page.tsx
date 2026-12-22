import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { VenueLayoutsClient } from "./venue-layouts-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

export default async function VenueLayoutsPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/ticketing/venues");
  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">TIX-2</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t("dashboard.tix_venues_title")}</h1>
        <p className="text-sm text-slate-600">
          {t("dashboard.tix_venues_lede")}
        </p>
      </div>
      <VenueLayoutsClient />
    </div>
  );
}
