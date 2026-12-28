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
import { APP_FAMILIES, type AppFamilyId } from "@/lib/design-system/app-families";

function formatEventDate(value: string | null, locale: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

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
  const { t, locale } = useLocale();
  const firstName = summary.firstName || t("dashboard.home_hi_fallback");
  const familyOrder: AppFamilyId[] = [
    "identity",
    "finance",
    "intelligence",
    "commerce",
    "events",
    "creative",
    "memories",
  ];
  const recommendations = [
    !summary.primaryCard
      ? { href: "/dashboard/business-card", label: t("dashboard.home_rec_card") }
      : null,
    summary.unreadMessageCount && summary.unreadMessageCount > 0
      ? { href: "/dashboard/messages", label: t("dashboard.home_rec_messages") }
      : null,
    summary.upcomingEvents.length > 0
      ? { href: "/dashboard/events", label: t("dashboard.home_rec_events") }
      : null,
    summary.registeredAccessories.length > 0
      ? { href: "/dashboard/celefind", label: t("dashboard.home_rec_devices") }
      : null,
  ].filter((item): item is { href: string; label: string } => item !== null);

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-4 sm:max-w-5xl sm:space-y-5 sm:pb-6 lg:max-w-6xl">
      <header className="overflow-hidden rounded-[1.75rem] border border-teal-900/20 bg-[#0F3D3A] px-4 py-5 text-[#E7F6F4] shadow-[0_18px_40px_rgba(15,61,58,0.28)] dark:border-teal-800/40 sm:px-6 sm:py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7EE0D6]">Celeventic</p>
            <h1 className="mt-1 truncate font-[family-name:var(--font-card-display)] text-2xl font-semibold tracking-tight sm:text-3xl">
              {t("dashboard.home_hi", { name: firstName })}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75">
              {t("dashboard.home_identity_lede")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={notificationsHref}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7EE0D6]"
              aria-label={t("dashboard.home_notifications")}
            >
              <BellIcon className="h-5 w-5" />
            </Link>
            <Link
              href={profileHref}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7EE0D6]"
              aria-label={t("dashboard.home_profile")}
            >
              <YouIcon className="h-5 w-5" />
            </Link>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/dashboard/scan" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            {t("landing.celeyou_chip_qr")}
          </Link>
          <Link href="/dashboard/celeid" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            {t("dashboard.home_identity_hub")}
          </Link>
          <Link href="/dashboard/business-card" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            {t("landing.celeyou_chip_nfc")}
          </Link>
          <Link href="/palm" className="inline-flex min-h-10 items-center rounded-full border border-[#7EE0D6]/70 px-3 text-xs font-semibold text-[#7EE0D6]">
            {t("landing.celeyou_chip_palm")}
          </Link>
          <span className="inline-flex min-h-10 items-center rounded-full border border-white/25 px-3 text-xs font-semibold text-white/80">
            {t("landing.celeyou_chip_zero")}
          </span>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="cele-btn cele-btn-primary"
          onClick={() => document.querySelector<HTMLInputElement>("[data-global-search]")?.focus()}
        >
          {t("dashboard.home_search")}
        </button>
      </div>

      <section className="cele-card p-4" aria-label={t("dashboard.home_families")}>
        <h2 className="text-sm font-semibold text-[color:var(--shell-text)]">{t("dashboard.home_families")}</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {familyOrder.map((id) => {
            const family = APP_FAMILIES[id];
            const href = family.links[0]?.href ?? "/dashboard";
            return (
              <Link key={id} href={href} className="cele-family-link justify-center">
                {t(family.labelKey)}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label={t("dashboard.home_activity")}>
        <Link href="/dashboard/invitations" className="cele-card p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--shell-text-muted)]">{t("dashboard.home_invitations")}</p>
          <p className="mt-1 text-2xl font-semibold text-[color:var(--shell-text)]">{summary.invitationCount}</p>
        </Link>
        <Link href="/dashboard/tickets" className="cele-card p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--shell-text-muted)]">{t("dashboard.home_tickets")}</p>
          <p className="mt-1 text-2xl font-semibold text-[color:var(--shell-text)]">{summary.ticketOrderCount}</p>
        </Link>
        <Link href="/dashboard/messages" className="cele-card p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--shell-text-muted)]">{t("dashboard.home_unread")}</p>
          <p className="mt-1 text-2xl font-semibold text-[color:var(--shell-text)]">
            {summary.unreadMessageCount == null ? t("dashboard.home_unread_unavailable") : summary.unreadMessageCount}
          </p>
        </Link>
      </section>

      <section className="cele-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[color:var(--shell-text)]">{t("dashboard.home_upcoming")}</h2>
          <Link href="/dashboard/events" className="text-xs font-semibold text-[#0B8A83]">
            {t("dashboard.home_view_events")}
          </Link>
        </div>
        {summary.upcomingEvents.length === 0 ? (
          <p className="mt-3 text-sm text-[color:var(--shell-text-muted)]">{t("dashboard.home_no_upcoming")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-[color:var(--shell-border)]">
            {summary.upcomingEvents.map((event) => (
              <li key={event.id}>
                <Link href={`/dashboard/events/${event.id}`} className="flex min-h-11 items-center justify-between gap-3 py-2">
                  <span className="truncate text-sm font-medium text-[color:var(--shell-text)]">{event.title}</span>
                  <span className="shrink-0 text-xs text-[color:var(--shell-text-muted)]">
                    {formatEventDate(event.startDate, locale) ?? event.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cele-card p-4">
        <h2 className="text-sm font-semibold text-[color:var(--shell-text)]">{t("dashboard.home_reminders")}</h2>
        {summary.upcomingEvents.length === 0 ? (
          <p className="mt-3 text-sm text-[color:var(--shell-text-muted)]">{t("dashboard.home_no_reminders")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {summary.upcomingEvents.map((event) => (
              <li key={`reminder-${event.id}`}>
                <Link href={`/dashboard/events/${event.id}`} className="flex min-h-11 items-center justify-between gap-3">
                  <span className="truncate text-sm font-medium text-[color:var(--shell-text)]">{event.title}</span>
                  <span className="shrink-0 text-xs text-[color:var(--shell-text-muted)]">
                    {formatEventDate(event.startDate, locale) ?? event.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cele-card p-4">
        <h2 className="text-sm font-semibold text-[color:var(--shell-text)]">{t("dashboard.home_recommendations")}</h2>
        {recommendations.length === 0 ? (
          <p className="mt-3 text-sm text-[color:var(--shell-text-muted)]">{t("dashboard.home_rec_none")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recommendations.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex min-h-11 items-center text-sm font-semibold text-[#0B8A83]">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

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
