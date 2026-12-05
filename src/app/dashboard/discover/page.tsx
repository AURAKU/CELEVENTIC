import Link from "next/link";
import {
  Calendar,
  Store,
  MapPin,
  Sparkles,
  Ticket,
  Mail,
  Users,
  QrCode,
  Palette,
  Image,
  LayoutDashboard,
} from "lucide-react";
import { DISCOVER_CATALOG } from "@/lib/ecosystem/shell-catalog";

const ICONS = {
  events: Calendar,
  invitations: Mail,
  tickets: Ticket,
  rsvp: Users,
  admission: QrCode,
  studio: Palette,
  marketplace: Store,
  venues: MapPin,
  memory: Image,
  inspiration: Sparkles,
  workspace: LayoutDashboard,
} as const;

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

      <div className="grid gap-3 sm:grid-cols-2">
        {DISCOVER_CATALOG.map((tile) => {
          const Icon = ICONS[tile.id as keyof typeof ICONS] ?? Calendar;
          return (
            <Link
              key={tile.id}
              href={tile.webPath}
              className="flex min-h-[96px] items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#0B8A83]/40 hover:bg-teal-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:bg-slate-950"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0B8A83] dark:bg-teal-950/50">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  {tile.title}
                </span>
                <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">
                  {tile.description}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
