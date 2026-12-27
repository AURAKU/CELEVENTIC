"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { GUIDE_GROWTH_LINKS } from "@/lib/celeventic-guide/platform-journey";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeGuideGrowthLabel } from "@/lib/celeventic-guide/guide-chrome-i18n";

/**
 * Compact CTA for landing + /guide. Links to the full interactive walkthrough page.
 */
export function JourneyWalkthroughTeaser({ className }: { className?: string }) {
  const { t } = useLocale();
  return (
    <section
      aria-label={t("guide.teaser_aria")}
      className={cn(
        "relative overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-900 via-brand-700 to-slate-900 text-white",
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_18%_0%,rgba(212,166,58,0.4),transparent_42%),radial-gradient(circle_at_90%_80%,rgba(255,255,255,0.08),transparent_40%)]"
        aria-hidden
      />
      <div className="relative flex flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="max-w-xl space-y-2">
          <p className="text-xs uppercase tracking-[0.22em] text-brand-100/90">{t("dashboard.admin_guides_title")}</p>
          <h2 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">
            {t("guide.see_how")}
          </h2>
          <p className="text-sm text-white/75 leading-relaxed">
            {t("guide.teaser_lede")}
          </p>
          <ul className="flex flex-wrap gap-1.5 pt-1" aria-label={t("guide.teaser_products")}>
            {GUIDE_GROWTH_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-8 items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  {localizeGuideGrowthLabel(item.label, t)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href="/guide/how-celeventic-works"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-brand-900 transition hover:bg-brand-50"
          >
            {t("guide.full_walkthrough")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            href="/guide"
            className="inline-flex items-center rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
          >
            {t("guide.browse_all")}
          </Link>
        </div>
      </div>
    </section>
  );
}
