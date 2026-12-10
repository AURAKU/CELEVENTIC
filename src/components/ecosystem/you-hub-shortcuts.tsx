"use client";

import { YOU_HUB_LINKS } from "@/lib/ecosystem/shell-catalog";
import { SURFACE_ICON } from "@/lib/icons/registry";
import { ServiceTile } from "@/components/icons/service-tile";
import { useLocale } from "@/components/i18n/locale-provider";

function text(t: (key: string) => string, key: string, fallback: string) {
  const value = t(key);
  return value && value !== key ? value : fallback;
}

export function YouHubShortcuts() {
  const { t } = useLocale();
  return (
    <section aria-label={text(t, "ecosystem.you_title", "Your account")} className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-950 dark:text-white">
          {text(t, "ecosystem.you_title", "Your account")}
        </h2>
        <p className="text-sm text-slate-700 dark:text-slate-200">
          {text(t, "ecosystem.you_intro", "CeleYou identity, CelePay wallet, messaging and privacy.")}
        </p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2.5">
        {YOU_HUB_LINKS.map((link) => (
          <ServiceTile
            key={link.id}
            iconId={SURFACE_ICON[link.id] ?? "nav-you"}
            href={link.webPath}
            label={link.title}
            description={text(t, `ecosystem.tile_${link.id}`, link.description)}
            availability={
              link.id === "celepay" || link.id === "celewallet"
                ? "restricted"
                : link.id === "celepocket"
                  ? "preview"
                  : "available"
            }
            availabilityLabel={
              link.id === "celepay"
                ? text(t, "ecosystem.availability_gated_status", "Gated — open for status")
                : link.id === "celewallet"
                  ? text(t, "ecosystem.availability_restricted", "Restricted")
                  : link.id === "celepocket"
                    ? text(t, "ecosystem.availability_preview", "Preview")
                    : undefined
            }
          />
        ))}
      </div>
    </section>
  );
}
