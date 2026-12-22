import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CatalogManagerClient } from "./catalog-manager-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

export default async function MerchantCatalogPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/commerce/catalog");
  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">COM-2</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t("dashboard.mkt_catalog_title")}</h1>
        <p className="text-sm text-slate-600">
          {t("dashboard.mkt_catalog_lede")}
        </p>
      </div>
      <CatalogManagerClient />
    </div>
  );
}
