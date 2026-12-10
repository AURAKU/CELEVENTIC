"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CeleventicIcon, type CeleventicIconId } from "@/components/icons/celeventic-icon";
import { getCeleventicIcon } from "@/lib/icons/registry";
import {
  AvailabilityIndicator,
  type AvailabilityKind,
} from "@/components/icons/availability-indicator";

export function ServiceTile({
  iconId,
  href,
  label,
  description,
  availability = "available",
  availabilityLabel,
  navigable = true,
  featured = false,
  className,
}: {
  iconId: CeleventicIconId;
  href?: string;
  label: string;
  description?: string;
  availability?: AvailabilityKind;
  availabilityLabel?: string;
  navigable?: boolean;
  featured?: boolean;
  className?: string;
}) {
  const icon = getCeleventicIcon(iconId);
  const blocked = !navigable;
  const body = (
    <>
      <span
        className={cn(
          "flex items-center justify-center rounded-2xl border border-white/80 bg-white shadow-sm",
          "dark:border-slate-700 dark:bg-slate-950",
          featured ? "h-16 w-16" : "h-14 w-14"
        )}
        style={{ color: icon.accent }}
      >
        <CeleventicIcon id={iconId} size={featured ? 40 : 32} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-900 dark:text-slate-50">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-snug text-slate-600 dark:text-slate-300">
            {description}
          </span>
        ) : null}
        <span className="mt-1.5 block">
          <AvailabilityIndicator kind={availability} label={availabilityLabel} />
        </span>
      </span>
    </>
  );

  const classes = cn(
    "group flex min-h-[72px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left",
    "transition-transform duration-150 motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2",
    "dark:focus-visible:ring-offset-slate-950",
    blocked
      ? "cursor-not-allowed border-dashed border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-600 dark:bg-slate-900/70"
      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800/90 dark:hover:border-slate-500",
    featured && !blocked && "sm:col-span-2 border-t-4",
    className
  );

  const style = featured && !blocked ? { borderTopColor: icon.accent } : undefined;

  if (blocked || !href) {
    return (
      <div className={classes} style={style} aria-disabled="true" title={description ?? label}>
        {body}
      </div>
    );
  }

  return (
    <Link href={href} className={classes} style={style} title={description ?? label} aria-label={label}>
      {body}
    </Link>
  );
}

export function ServiceTileGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-1 gap-2.5 sm:grid-cols-2", className)}>{children}</div>;
}
