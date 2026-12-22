"use client";

import Link from "next/link";
import {
  Building2,
  CreditCard,
  KeyRound,
  Palette,
  Plug,
  Shield,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

export type SettingsTab =
  | "account"
  | "organization"
  | "team"
  | "permissions"
  | "branding"
  | "integrations"
  | "privacy"
  | "security"
  | "billing";

const TABS: {
  id: SettingsTab;
  labelKey: string;
  icon: typeof User;
  hintKey: string;
  adminOnly?: boolean;
}[] = [
  { id: "account", labelKey: "dashboard.set_tab_account", icon: User, hintKey: "dashboard.set_tab_account_hint" },
  { id: "organization", labelKey: "dashboard.set_tab_org", icon: Building2, hintKey: "dashboard.set_tab_org_hint" },
  { id: "team", labelKey: "dashboard.set_tab_team", icon: Users, hintKey: "dashboard.set_tab_team_hint" },
  { id: "permissions", labelKey: "dashboard.set_tab_perm", icon: KeyRound, hintKey: "dashboard.set_tab_perm_hint" },
  { id: "branding", labelKey: "dashboard.set_tab_brand", icon: Palette, hintKey: "dashboard.set_tab_brand_hint" },
  { id: "integrations", labelKey: "dashboard.set_tab_int", icon: Plug, hintKey: "dashboard.set_tab_int_hint", adminOnly: true },
  { id: "privacy", labelKey: "dashboard.set_tab_privacy", icon: Shield, hintKey: "dashboard.set_tab_privacy_hint" },
  { id: "security", labelKey: "dashboard.set_tab_security", icon: ShieldCheck, hintKey: "dashboard.set_tab_security_hint" },
  { id: "billing", labelKey: "dashboard.set_tab_billing", icon: CreditCard, hintKey: "dashboard.set_tab_billing_hint" },
];

export function SettingsTabs({
  active,
  isAdmin = false,
}: {
  active: SettingsTab;
  isAdmin?: boolean;
}) {
  const { t } = useLocale();
  const visibleTabs = TABS.filter((tab) => isAdmin || !tab.adminOnly);

  return (
    <nav
      aria-label={t("dashboard.set_nav")}
      className="rounded-2xl border border-slate-200/80 bg-white/90 p-1.5 shadow-[0_4px_24px_rgba(15,23,42,0.04)]"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const href =
            tab.id === "account"
              ? "/dashboard/settings"
              : `/dashboard/settings?tab=${tab.id}`;
          const isActive = active === tab.id;

          return (
            <Link
              key={tab.id}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all touch-manipulation",
                isActive
                  ? "bg-[#0B8A83] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  isActive ? "bg-white/15" : "bg-slate-100 text-slate-500"
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-tight">{t(tab.labelKey)}</span>
                <span
                  className={cn(
                    "block text-[11px] leading-tight mt-0.5 truncate",
                    isActive ? "text-white/75" : "text-slate-400"
                  )}
                >
                  {t(tab.hintKey)}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
