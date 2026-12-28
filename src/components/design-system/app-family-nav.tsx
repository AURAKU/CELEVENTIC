"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/i18n/locale-provider";
import { APP_FAMILIES, type AppFamilyId } from "@/lib/design-system/app-families";

export function AppFamilyNav({ family }: { family: AppFamilyId }) {
  const { t } = useLocale();
  const pathname = usePathname();
  const spec = APP_FAMILIES[family];

  return (
    <nav className="cele-family-nav" aria-label={t(spec.labelKey)}>
      {spec.links.map((link) => {
        const current = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className="cele-family-link"
            aria-current={current ? "page" : undefined}
          >
            {t(link.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
