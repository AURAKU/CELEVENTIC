"use client";

import { financialQuickActions } from "@/lib/ecosystem/app-launcher";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import type { CeleventicIconId } from "@/components/icons/celeventic-icon";
import { CeleventicIconButton } from "@/components/icons/nav-controls";
import { useLocale } from "@/components/i18n/locale-provider";

const ICONS: Record<string, CeleventicIconId> = {
  scan: "scan-qr",
  pay: "action-pay",
  receive: "action-receive",
  wallet: "wallet",
};

const LABEL_KEYS: Record<string, string> = {
  scan: "dashboard.action_scan",
  pay: "dashboard.action_pay",
  receive: "dashboard.action_receive",
  wallet: "dashboard.action_wallet",
};

const REASON_KEYS: Record<string, string> = {
  "Payments aren’t available on your account yet": "dashboard.pay_unavailable",
  "Receiving money isn’t available yet": "dashboard.receive_unavailable",
};

export function FinancialQuickActionsBar({
  featureFlags,
}: {
  featureFlags: Record<EcosystemFeatureKey, boolean>;
}) {
  const { t } = useLocale();
  const actions = financialQuickActions(featureFlags);

  return (
    <section aria-label={t("dashboard.quick_actions_aria")} className="space-y-2">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t("dashboard.quick_actions")}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {actions.map((action) => (
          <CeleventicIconButton
            key={action.id}
            iconId={ICONS[action.id] ?? "wallet"}
            label={t(LABEL_KEYS[action.id] ?? "dashboard.action_wallet")}
            href={action.enabled ? action.href : undefined}
            disabled={!action.enabled}
          />
        ))}
      </div>
      {actions.some((action) => !action.enabled && action.reason) ? (
      <p className="text-xs text-slate-600 dark:text-slate-300">
        {actions
          .filter((action) => !action.enabled && action.reason)
          .map((action) => action.reason)
          .filter((reason, index, list) => list.indexOf(reason) === index)
          .map((reason) => t(REASON_KEYS[reason ?? ""] ?? "dashboard.pay_unavailable"))
          .join(" ")}
      </p>
      ) : null}
    </section>
  );
}
