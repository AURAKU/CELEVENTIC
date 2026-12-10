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
  layout = "row",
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
  layout?: "row" | "stack";
  className?: string;
}) {
  const icon = getCeleventicIcon(iconId);
  const blocked = !navigable;
  const stacked = layout === "stack";
  const body = (
    <>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 shadow-sm",
          "dark:border-slate-600 dark:bg-slate-900",
          stacked ? "h-11 w-11" : featured ? "h-16 w-16" : "h-14 w-14"
        )}
        style={{ color: icon.accent }}
      >
        <CeleventicIcon id={iconId} size={stacked ? 28 : featured ? 40 : 32} />
      </span>
      <span className={cn("min-w-0", stacked ? "w-full" : "flex-1")}>
        <span className={cn("block font-semibold text-slate-950 dark:text-slate-50", stacked ? "text-xs leading-tight" : "text-sm")}>{label}</span>
        {description ? (
          <span className={cn("mt-0.5 block text-xs leading-snug text-slate-700 dark:text-slate-200", stacked && "sr-only")}>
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
    "group flex gap-3 rounded-2xl border px-3 py-2.5",
    stacked ? "min-h-[4.75rem] flex-col items-center px-2 py-2 text-center" : "min-h-[72px] items-center text-left",
    "transition-transform duration-150 motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2",
    "dark:focus-visible:ring-offset-slate-950",
    blocked
      ? "cursor-not-allowed border-dashed border-slate-400 bg-slate-100 text-slate-800 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100"
      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800/90 dark:hover:border-slate-500",
    featured && !blocked && !stacked && "sm:col-span-2 border-t-4",
    featured && !blocked && stacked && "ring-2 ring-[#0B6E68]/40",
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
