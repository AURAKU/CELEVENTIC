import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SeatMapClient } from "./seat-map-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

export default async function SeatMapPage({
  params,
}: {
  params: Promise<{ layoutId: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login");
  const { layoutId } = await params;
  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">TIX-2</p>
        <h1 className="text-2xl font-bold">{t("dashboard.tix_map_title")}</h1>
        <p className="text-sm text-slate-600">
          {t("dashboard.tix_map_lede")}
        </p>
      </div>
      <SeatMapClient layoutId={layoutId} />
    </div>
  );
}
