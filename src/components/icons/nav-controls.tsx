"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { CeleventicIcon, type CeleventicIconId } from "@/components/icons/celeventic-icon";

export function CeleventicNavItem({
  href,
  iconId,
  label,
  active = false,
  prominent = false,
  tone = "default",
  onClick,
}: {
  href: string;
  iconId: CeleventicIconId;
  label: string;
  active?: boolean;
  prominent?: boolean;
  tone?: "default" | "inverse";
  onClick?: () => void;
}) {
  const inverse = tone === "inverse";
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={cn(
        "flex min-h-11 min-w-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold",
        "touch-manipulation transition-colors motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]",
        prominent && "justify-center",
        inverse
          ? active
            ? "bg-white/15 text-white"
            : "text-slate-200 hover:bg-white/10 hover:text-white"
          : active
            ? "text-[#0B8A83] dark:text-teal-300"
            : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      )}
    >
      <CeleventicIcon
        id={iconId}
        size={prominent ? 28 : 20}
        tone={inverse ? "inherit" : "duotone"}
        motion={prominent && iconId === "scan-qr"}
        className={cn(prominent && "text-white")}
      />
      <span className={cn("truncate", prominent && "text-[11px] font-semibold text-current")}>{label}</span>
    </Link>
  );
}

export function CeleventicIconButton({
  iconId,
  label,
  href,
  disabled = false,
  pressed = false,
  onClick,
}: {
  iconId: CeleventicIconId;
  label: string;
  href?: string;
  disabled?: boolean;
  pressed?: boolean;
  onClick?: () => void;
}) {
  const className = cn(
    "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold",
    "touch-manipulation transition-colors motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]",
    disabled
      ? "cursor-not-allowed border border-dashed border-slate-300 bg-slate-50 text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
      : pressed
        ? "bg-[#0B8A83] text-white"
        : "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
  );
  const inner = (
    <>
      <CeleventicIcon id={iconId} size={20} tone={pressed ? "inherit" : "duotone"} motion={iconId === "scan-qr"} />
      <span>{label}</span>
    </>
  );
  if (disabled || !href) {
    return (
      <button type="button" className={className} disabled={disabled} aria-disabled={disabled || undefined} aria-pressed={pressed || undefined} onClick={onClick} title={label}>
        {inner}
      </button>
    );
  }
  return (
    <Link href={href} className={className} aria-pressed={pressed || undefined} aria-label={label}>
      {inner}
    </Link>
  );
}
