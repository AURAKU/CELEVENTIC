"use client";

import { useState } from "react";
import type { AppLauncherItem } from "@/lib/ecosystem/app-launcher";
import type { AvailabilityKind } from "@/components/icons/availability-indicator";
import { ServiceTile } from "@/components/icons/service-tile";
import { useLocale } from "@/components/i18n/locale-provider";

const GROUPS: Array<{ id: AppLauncherItem["category"]; labelKey: string; en: string; fr: string }> = [
  { id: "events", labelKey: "ecosystem.group_events", en: "Events", fr: "Événements" },
  { id: "identity", labelKey: "ecosystem.group_identity", en: "Identity", fr: "Identité" },
  { id: "communication", labelKey: "ecosystem.group_messages", en: "Messages", fr: "Messages" },
  { id: "financial", labelKey: "ecosystem.group_money", en: "Money", fr: "Argent" },
  { id: "commerce", labelKey: "ecosystem.group_commerce", en: "Commerce", fr: "Commerce" },
  { id: "intelligence", labelKey: "ecosystem.group_assistant", en: "Assistant", fr: "Assistant" },
  { id: "accessories", labelKey: "ecosystem.group_find", en: "Find", fr: "Recherche" },
];

const COLLAPSED_COUNT = 8;

const AVAILABILITY_KEYS: Record<string, string> = {
  Available: "ecosystem.availability_available",
  "Early access": "ecosystem.availability_early",
  Sandbox: "ecosystem.availability_sandbox",
  "Sandbox / restricted": "ecosystem.availability_sandbox",
  "Practice mode": "ecosystem.availability_practice_mode",
  "Coming soon": "ecosystem.availability_soon",
  "Hardware required": "ecosystem.availability_hardware",
  Restricted: "ecosystem.availability_restricted",
  "Not available yet": "ecosystem.availability_not_available",
  Preview: "ecosystem.availability_preview",
  "Preview gated": "ecosystem.availability_preview_gated",
  "Preview not enabled": "ecosystem.availability_preview_gated",
  "Not enabled yet": "ecosystem.availability_not_enabled",
  "Gated — open for status": "ecosystem.availability_gated_status",
  "No funded balance": "ecosystem.availability_no_balance",
  "Sandbox QR": "ecosystem.availability_sandbox_qr",
  "Practice payments": "ecosystem.availability_practice_payments",
  "Practice wallet": "ecosystem.availability_practice_wallet",
  "Recovery preview": "ecosystem.availability_preview",
  "No live tracking": "ecosystem.availability_restricted",
};

function translated(t: (key: string) => string, key: string, fallback: string) {
  const value = t(key);
  return value && value !== key ? value : fallback;
}

function kindFor(item: AppLauncherItem): AvailabilityKind {
  if (
    item.availabilityLabel === "Preview" ||
    item.availabilityLabel === "Preview gated" ||
    item.availabilityLabel === "Preview not enabled"
  ) {
    return "preview";
  }
  if (item.availability === "foundation" && item.availabilityLabel === "Available") return "available";
  return item.availability;
}

export function AppLauncherGrid({
  items,
  title = "Services",
}: {
  items: AppLauncherItem[];
  title?: string;
}) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const french = locale.startsWith("fr");

  return (
    <section aria-label="Ecosystem application launcher" className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
      </div>
      {GROUPS.map((group) => {
        const groupItems = items.filter((item) => item.category === group.id);
        if (groupItems.length === 0) return null;
        const featured = groupItems.filter((item) => item.featured);
        const rest = groupItems.filter((item) => !item.featured);
        const expanded = open[group.id] === true;
        const hidden = !expanded && rest.length > COLLAPSED_COUNT ? rest.slice(COLLAPSED_COUNT) : [];
        const visible = expanded ? rest : rest.slice(0, COLLAPSED_COUNT);
        const label = t(group.labelKey);
        const heading = label && label !== group.labelKey ? label : french ? group.fr : group.en;
        return (
          <div key={group.id} className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-700 dark:text-slate-200">
              {heading}
            </h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
              {[...featured, ...visible].map((item) => {
                const availabilityKey = AVAILABILITY_KEYS[item.availabilityLabel];
                const purposeId = item.id === "celeai" ? "celepocket" : item.id;
                const purposeKey = `ecosystem.tile_${purposeId}`;
                return (
                <ServiceTile
                  key={item.id}
                  iconId={item.iconId}
                  href={item.href}
                  label={item.label}
                  description={translated(t, purposeKey, item.purpose)}
                  availability={kindFor(item)}
                  availabilityLabel={
                    availabilityKey
                      ? translated(t, availabilityKey, item.availabilityLabel)
                      : item.availabilityLabel
                  }
                  navigable={item.navigable}
                  featured={item.featured}
                  layout="stack"
                />
                );
              })}
            </div>
            {hidden.length > 0 ? (
              <button
                type="button"
                className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#0B8A83] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]"
                onClick={() => setOpen((current) => ({ ...current, [group.id]: true }))}
              >
                {french ? `Voir tout (${groupItems.length})` : `View all (${groupItems.length})`}
              </button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
