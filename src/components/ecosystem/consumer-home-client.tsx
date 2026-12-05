"use client";

import Link from "next/link";
import { Bell, UserRound } from "lucide-react";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import type { IntelligentHomeSummary } from "@/lib/ecosystem/intelligent-home";
import type { AppLauncherItem } from "@/lib/ecosystem/app-launcher";
import { IntelligentHomeDock } from "@/components/dashboard/intelligent-home-dock";
import { AppLauncherGrid } from "@/components/ecosystem/app-launcher-grid";
import { FinancialQuickActionsBar } from "@/components/ecosystem/financial-quick-actions";
import { HomeNotificationsPanel } from "@/components/ecosystem/home-notifications";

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
  return (
    <div className="mx-auto max-w-3xl space-y-5 sm:max-w-5xl">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">Celeventic</p>
          <h1 className="truncate text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            Home
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={notificationsHref}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
          </Link>
          <Link
            href={profileHref}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="You — profile and ecosystem"
          >
            <UserRound className="h-5 w-5" />
          </Link>
        </div>
      </header>

      <FinancialQuickActionsBar featureFlags={featureFlags} />

      <AppLauncherGrid items={launcherItems} title="Your apps" />

      <HomeNotificationsPanel />

      <IntelligentHomeDock summary={summary} featureFlags={featureFlags} />

      <p className="pb-2 text-center text-[11px] text-slate-500">
        Professional EventOS tools remain at{" "}
        <Link href="/dashboard/workspace" className="font-semibold text-[#0B8A83] hover:underline">
          Event workspace
        </Link>
        .
      </p>
    </div>
  );
}
