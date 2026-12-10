"use client";

import { DISCOVER_CATALOG } from "@/lib/ecosystem/shell-catalog";
import { SURFACE_ICON } from "@/lib/icons/registry";
import { ServiceTile } from "@/components/icons/service-tile";
import { useLocale } from "@/components/i18n/locale-provider";

/**
 * Discover pillar — EventOS + marketplace surfaces inside the unified shell (UX-1F).
 * Catalog kept in sync with packages/contracts for native continuity (UX-1J).
 */
function text(t: (key: string) => string, key: string, fallback: string) {
  const value = t(key);
  return value && value !== key ? value : fallback;
}

export default function DiscoverPage() {
  const { t } = useLocale();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B6E68] dark:text-[#5EEAD4]">
          {text(t, "ecosystem.discover_eyebrow", "Discover")}
        </p>
        <h1 className="text-xl font-bold text-slate-950 dark:text-white sm:text-2xl">
          {text(t, "ecosystem.discover_title", "Explore Celeventic")}
        </h1>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
          {text(t, "ecosystem.discover_intro", "Events, invitations, tickets, studio, marketplace and memories.")}
        </p>
      </header>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2.5">
        {DISCOVER_CATALOG.map((tile) => (
          <ServiceTile
            key={tile.id}
            iconId={SURFACE_ICON[tile.id] ?? "events-calendar"}
            href={tile.webPath}
            label={tile.title}
            description={text(t, `ecosystem.tile_${tile.id}`, tile.description)}
            featured={tile.id === "tickets"}
          />
        ))}
      </div>
    </div>
  );
}
