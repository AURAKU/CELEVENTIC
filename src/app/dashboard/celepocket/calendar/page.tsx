import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { CelePocketProductMark } from "@/components/celepocket/celepocket-product-mark";
import { CalendarClient } from "./calendar-client";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

export default async function CelePocketCalendarPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepocket/calendar");

  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, messages[locale], params);

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <CelePocketProductMark detail={t("dashboard.pkt_cal_detail")} />
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{t("dashboard.pkt_cal_title")}</h1>
        <p className="text-sm text-slate-600">
          {t("dashboard.pkt_cal_lede")}
        </p>
        <Link href="/dashboard/celepocket" className="text-xs font-semibold text-sky-700">
          {t("dashboard.pkt_cal_back")}
        </Link>
      </div>
      <CalendarClient />
    </div>
  );
}
