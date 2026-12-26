"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/layout/logo";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  FOOTER_COMPANY_LINKS,
  FOOTER_PRODUCT_LINKS,
  FOOTER_SOLUTION_LINKS,
} from "@/lib/ecosystem/footer-catalog";
import { FooterAttribution } from "@/components/layout/footer-attribution";

type FooterLink = { label: string; href: string };

function FooterLinks({ links }: { links: FooterLink[] }) {
  return (
    <ul className="space-y-0.5">
      {links.map((link) => (
        <li key={link.href + link.label}>
          <Link
            href={link.href}
            className="inline-flex min-h-11 items-center text-sm leading-snug text-slate-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <details className="border-b border-white/10 md:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-xs font-semibold uppercase tracking-wider text-white">
          {title}
        </summary>
        <FooterLinks links={links} />
      </details>
      <nav aria-label={title} className="hidden md:block">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white">{title}</h4>
        <FooterLinks links={links} />
      </nav>
    </div>
  );
}

function mapCatalog(
  entries: readonly { labelKey: string; href: string }[],
  t: (key: string) => string
): FooterLink[] {
  return entries.map((entry) => ({ label: t(entry.labelKey), href: entry.href }));
}

export function Footer() {
  const pathname = usePathname();
  const { t } = useLocale();
  if (pathname !== "/") return null;

  const product = mapCatalog(FOOTER_PRODUCT_LINKS, t);
  const solutions = mapCatalog(FOOTER_SOLUTION_LINKS, t);
  const company = mapCatalog(FOOTER_COMPANY_LINKS, t);

  const legal: FooterLink[] = [
    { label: t("footer.legal_center"), href: "/legal" },
    { label: t("footer.terms"), href: "/legal/terms" },
    { label: t("footer.privacy"), href: "/legal/privacy" },
    { label: t("footer.refund"), href: "/legal/refund" },
    { label: t("footer.cookie_policy"), href: "/legal/cookie" },
    { label: t("footer.revision_policy"), href: "/legal/revision-policy" },
    { label: t("footer.ip_policy"), href: "/legal/intellectual-property" },
    { label: t("footer.data_rights"), href: "/legal/data-rights" },
  ];

  return (
    <footer className="relative overflow-hidden bg-slate-950 text-slate-200">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />

      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
          <div className="max-w-sm shrink-0">
            <Logo variant="light" size="md" />
            <div className="mt-3 space-y-1.5 text-sm leading-relaxed text-slate-200">
              <p className="font-medium text-white">{t("footer.tagline_lead")}</p>
              <p className="text-xs italic tracking-wide text-brand-200/90">{t("footer.tagline_motto")}</p>
              <p>{t("footer.tagline")}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 items-start gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-x-10 lg:flex-1">
            <FooterColumn title={t("footer.product")} links={product} />
            <FooterColumn title={t("footer.solutions")} links={solutions} />
            <FooterColumn title={t("footer.company")} links={company} />
          </div>
        </div>

        <nav
          aria-label={t("footer.legal")}
          className="mt-10 border-t border-slate-800/60 pt-6"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
            {t("footer.legal")}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {legal.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-sm text-slate-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="mt-8 border-t border-slate-800/60 pt-6 text-center text-sm text-white">
          © {new Date().getFullYear()} Celeventic. {t("footer.rights")}
        </p>
        <FooterAttribution />
      </div>
    </footer>
  );
}