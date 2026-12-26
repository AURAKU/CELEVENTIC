"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

const LINKS = [
  { href: "/legal/about", labelKey: "corporate.nav_about" },
  { href: "/legal/leadership", labelKey: "corporate.nav_leadership" },
  { href: "/legal/press", labelKey: "corporate.nav_press" },
  { href: "/legal/contact", labelKey: "corporate.nav_contact" },
] as const;

export function CorporateNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const { t } = useLocale();

  return (
    <nav aria-label={t("corporate.nav_label")} className={className}>
      <ul className="space-y-1">
        {LINKS.map((link) => {
          const active = pathname === link.href || pathname?.startsWith(`${link.href}/`);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                className={cn(
                  "flex min-h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors",
                  active ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                {t(link.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}