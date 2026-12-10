import { DISCOVER_CATALOG } from "@/lib/ecosystem/shell-catalog";
import { SURFACE_ICON } from "@/lib/icons/registry";
import { ServiceTile } from "@/components/icons/service-tile";

/**
 * Discover pillar — EventOS + marketplace surfaces inside the unified shell (UX-1F).
 * Catalog kept in sync with packages/contracts for native continuity (UX-1J).
 */
export default function DiscoverPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">Discover</p>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
          Explore Celeventic
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Events, invitations, tickets, studio, marketplace and memories — existing tools, easier to
          find. Nothing here replaces your Event workspace.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {DISCOVER_CATALOG.map((tile) => (
          <ServiceTile
            key={tile.id}
            iconId={SURFACE_ICON[tile.id] ?? "events-calendar"}
            href={tile.webPath}
            label={tile.title}
            description={tile.description}
            featured={tile.id === "tickets"}
          />
        ))}
      </div>
    </div>
  );
}
