"use client";

import { financialQuickActions } from "@/lib/ecosystem/app-launcher";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import type { CeleventicIconId } from "@/components/icons/celeventic-icon";
import { CeleventicIconButton } from "@/components/icons/nav-controls";

const ICONS: Record<string, CeleventicIconId> = {
  scan: "scan-qr",
  pay: "action-pay",
  receive: "action-receive",
  wallet: "wallet",
};

export function FinancialQuickActionsBar({
  featureFlags,
}: {
  featureFlags: Record<EcosystemFeatureKey, boolean>;
}) {
  const actions = financialQuickActions(featureFlags);

  return (
    <section aria-label="Financial quick actions" className="space-y-2">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quick actions</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {actions.map((action) => (
          <CeleventicIconButton
            key={action.id}
            iconId={ICONS[action.id] ?? "wallet"}
            label={action.label}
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
          .join(" ")}
      </p>
      ) : null}
    </section>
  );
}
