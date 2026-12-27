"use client";

import Link from "next/link";
import { BellIcon, YouIcon } from "@/components/icons/shell-icon";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import type { IntelligentHomeSummary } from "@/lib/ecosystem/intelligent-home";
import type { AppLauncherItem } from "@/lib/ecosystem/app-launcher";
import { IntelligentHomeDock } from "@/components/dashboard/intelligent-home-dock";
import { AppLauncherGrid } from "@/components/ecosystem/app-launcher-grid";
import { FinancialQuickActionsBar } from "@/components/ecosystem/financial-quick-actions";
import { HomeNotificationsPanel } from "@/components/ecosystem/home-notifications";
import { useLocale } from "@/components/i18n/locale-provider";

export function ConsumerHomeClient({
  summary,
  featureFlags,
  launcherItems,
  notificationsHref = "/dashboard/notifications",
  profileHref = "/dashboard/ecosystem",
}: {
  summary: IntelligentHomeSummary;
  featureFlags: Record<EcosystemFeatureKey, boolean>;
  launcherItems: AppLauncherItem[];
  notificationsHref?: string;
  profileHref?: string;
}) {
  const { t } = useLocale();
  const firstName = summary.firstName || t("dashboard.home_hi_fallback");
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-4 sm:max-w-5xl sm:space-y-5 sm:pb-6">
      <header className="flex items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-gradient-to-br from-teal-50/80 via-white to-white px-4 py-3 dark:border-slate-800 dark:from-teal-950/30 dark:via-slate-950 dark:to-slate-950">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0B8A83]">Celeventic</p>
          <h1 className="truncate text-lg font-bold text-slate-900 dark:text-white sm:text-2xl">
            {t("dashboard.home_hi", { name: firstName })}
          </h1>
          <p className="text-[11px] text-slate-700 dark:text-slate-200">{t("dashboard.home_services_lede")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={notificationsHref}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label={t("dashboard.home_notifications")}
          >
            <BellIcon className="h-5 w-5" />
          </Link>
          <Link
            href={profileHref}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label={t("dashboard.home_profile")}
          >
            <YouIcon className="h-5 w-5" />
          </Link>
        </div>
      </header>

      <FinancialQuickActionsBar featureFlags={featureFlags} />

      <AppLauncherGrid items={launcherItems} title={t("dashboard.home_services")} />

      <HomeNotificationsPanel />

      <IntelligentHomeDock summary={summary} featureFlags={featureFlags} />

      <p className="pb-2 text-center text-[11px] text-slate-700 dark:text-slate-200">
        {t("dashboard.home_eventos_before")}{" "}
        <Link href="/dashboard/workspace" className="font-semibold text-[#0B8A83] hover:underline">
          {t("dashboard.home_event_workspace")}
        </Link>
        .
      </p>
    </div>
  );
}
