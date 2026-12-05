import Link from "next/link";
import { Calendar, Store, MapPin, Sparkles } from "lucide-react";

/**
 * Discover pillar — preserves EventOS + marketplace entry points inside the unified shell.
 */
export default function DiscoverPage() {
  const tiles = [
    {
      href: "/dashboard/events",
      title: "Events",
      description: "Browse and manage your celebrations",
      icon: Calendar,
    },
    {
      href: "/marketplace",
      title: "Marketplace",
      description: "Vendors, services and bookings",
      icon: Store,
    },
    {
      href: "/dashboard/venues",
      title: "Venues",
      description: "Discover spaces for your next event",
      icon: MapPin,
    },
    {
      href: "/dashboard/inspiration",
      title: "Inspiration",
      description: "Ideas and creative direction",
      icon: Sparkles,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">Discover</p>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
          Explore Celeventic
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Events, marketplace and creative tools — the same capabilities, easier to find.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {tiles.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="flex min-h-[96px] items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#0B8A83]/40 hover:bg-teal-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:bg-slate-950"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0B8A83] dark:bg-teal-950/50">
              <tile.icon className="h-5 w-5" aria-hidden="true" />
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
        ))}
      </div>
    </div>
  );
}
