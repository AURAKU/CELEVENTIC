"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

export type MemoryTab = "vault" | "guestbook" | "gallery" | "uploads" | "legacy";

const TABS: { id: MemoryTab; labelKey: string }[] = [
  { id: "vault", labelKey: "dashboard.nav_memory" },
  { id: "guestbook", labelKey: "dashboard.nav_guestbook" },
  { id: "gallery", labelKey: "dashboard.nav_gallery" },
  { id: "uploads", labelKey: "dashboard.nav_media_uploads" },
  { id: "legacy", labelKey: "dashboard.nav_legacy_archive" },
];

export function MemoryTabs({ active }: { active: MemoryTab }) {
  const { t } = useLocale();
  return (
    <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100/80 border border-slate-200/60 dark:bg-slate-900 dark:border-slate-700">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.id === "vault" ? "/dashboard/memory" : `/dashboard/memory?tab=${tab.id}`}
          className={cn(
            "px-3 py-2 rounded-lg text-sm font-medium transition-colors touch-manipulation",
            active === tab.id
              ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-950 dark:text-white dark:ring-slate-700"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800"
          )}
        >
          {t(tab.labelKey)}
        </Link>
      ))}
    </div>
  );
}
