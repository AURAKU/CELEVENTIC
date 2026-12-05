"use client";

import Link from "next/link";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
import type { AppLauncherItem } from "@/lib/ecosystem/app-launcher";
import { EcosystemStatusBadge } from "@/components/ecosystem/ecosystem-primitives";

function toneFor(availability: AppLauncherItem["availability"]): "success" | "warning" | "info" | "gated" | "neutral" {
  switch (availability) {
    case "available":
    case "foundation":
      return "success";
    case "sandbox":
      return "warning";
    case "restricted":
    case "hardware":
      return "gated";
    case "coming_soon":
      return "neutral";
    default:
      return "info";
  }
}

export function AppLauncherGrid({
  items,
  title = "Apps",
}: {
  items: AppLauncherItem[];
  title?: string;
}) {
  return (
    <section aria-label="Ecosystem application launcher" className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
        <p className="text-[11px] text-slate-500">Availability is verified per service</p>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-6">
        {items.map((item) => {
          const inner = (
            <>
              <span
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-900"
                style={{ color: item.accentHex }}
              >
                <EcosystemProductIcon iconId={item.iconId} size={20} />
              </span>
              <span className="mt-1.5 line-clamp-1 text-center text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                {item.label}
              </span>
              <span className="mt-0.5">
                <EcosystemStatusBadge tone={toneFor(item.availability)} className="text-[8px] px-1.5">
                  {item.availabilityLabel}
                </EcosystemStatusBadge>
              </span>
            </>
          );

          if (!item.navigable) {
            return (
              <div
                key={item.id}
                title={`${item.purpose} — ${item.availabilityLabel}`}
                className="flex min-h-[96px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-1.5 py-2.5 opacity-80 dark:border-slate-700 dark:bg-slate-900/40"
                aria-disabled="true"
              >
                {inner}
              </div>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              title={item.purpose}
              className="flex min-h-[96px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-1.5 py-2.5 transition-colors hover:border-[#0B8A83]/40 hover:bg-teal-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:bg-slate-950 dark:hover:border-teal-700"
            >
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
