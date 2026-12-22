"use client";

import { cn } from "@/lib/utils";

/** Compact account avatar for messages, lists, and chrome. */
export function UserAvatar({
  name,
  src,
  className,
  size = 36,
}: {
  name?: string | null;
  src?: string | null;
  className?: string;
  size?: number;
}) {
  const initial = (name?.trim()?.[0] ?? "?").toUpperCase();
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name ? `${name} avatar` : "Avatar"}
        width={size}
        height={size}
        className={cn("rounded-full object-cover shrink-0 bg-slate-100", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[#0B8A83]/15 text-[#0B8A83] font-semibold",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) }}
    >
      {initial}
    </span>
  );
}
