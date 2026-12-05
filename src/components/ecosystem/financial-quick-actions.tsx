"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, QrCode, Wallet } from "lucide-react";
import { financialQuickActions } from "@/lib/ecosystem/app-launcher";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";

const ICONS = {
  scan: QrCode,
  pay: ArrowUpRight,
  receive: ArrowDownLeft,
  wallet: Wallet,
} as const;

export function FinancialQuickActionsBar({
  featureFlags,
}: {
  featureFlags: Record<EcosystemFeatureKey, boolean>;
}) {
  const actions = financialQuickActions(featureFlags);

  return (
    <section aria-label="Financial quick actions" className="space-y-2">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quick actions</h2>
      <div className="grid grid-cols-4 gap-2">
        {actions.map((action) => {
          const Icon = ICONS[action.id as keyof typeof ICONS] ?? Wallet;
          const className =
            "flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]";

          if (!action.enabled) {
            return (
              <div
                key={action.id}
                title={action.reason}
                className={`${className} cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50`}
                aria-disabled="true"
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-semibold">{action.label}</span>
              </div>
            );
          }

          return (
            <Link
              key={action.id}
              href={action.href}
              className={`${className} border-slate-200 bg-white text-slate-900 hover:border-[#0B8A83]/45 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100`}
            >
              <Icon className="h-5 w-5 text-[#0B8A83]" aria-hidden="true" />
              <span className="text-xs font-semibold">{action.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
