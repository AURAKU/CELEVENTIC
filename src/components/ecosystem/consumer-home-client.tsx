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
    <div className="mx-auto max-w-3xl space-y-4 pb-4 sm:max-w-5xl sm:space-y-5 sm:pb-6">
      <header className="overflow-hidden rounded-[1.75rem] border border-teal-900/20 bg-[#0F3D3A] px-4 py-5 text-[#E7F6F4] shadow-[0_18px_40px_rgba(15,61,58,0.28)] dark:border-teal-800/40 sm:px-6 sm:py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7EE0D6]">Celeventic</p>
            <h1 className="mt-1 truncate font-[family-name:var(--font-card-display)] text-2xl font-semibold tracking-tight sm:text-3xl">
              Hi, {summary.firstName || "there"}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75">
              Life. Connected. Scan, message, pay, and host from one home — without a second identity.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={notificationsHref}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7EE0D6]"
              aria-label="Notifications"
            >
              <BellIcon className="h-5 w-5" />
            </Link>
            <Link
              href={profileHref}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7EE0D6]"
              aria-label="You — profile and ecosystem"
            >
              <YouIcon className="h-5 w-5" />
            </Link>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/dashboard/scan" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            Smart QR
          </Link>
          <Link href="/dashboard/business-card" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            NFC card
          </Link>
          <Link href="/palm" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            CelePalm
          </Link>
          <span className="inline-flex min-h-10 items-center rounded-full border border-white/25 px-3 text-xs font-semibold text-white/80">
            No app to install
          </span>
        </div>
      </header>

      <FinancialQuickActionsBar featureFlags={featureFlags} />

      <AppLauncherGrid items={launcherItems} title="Services" />

      <HomeNotificationsPanel />

      <IntelligentHomeDock summary={summary} featureFlags={featureFlags} />

      <p className="pb-2 text-center text-[11px] text-slate-700 dark:text-slate-200">
        Professional EventOS tools remain at{" "}
        <Link href="/dashboard/workspace" className="font-semibold text-[#0B8A83] hover:underline">
          Event workspace
        </Link>
        .
      </p>
    </div>
  );
}
