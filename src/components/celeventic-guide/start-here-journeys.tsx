"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { START_HERE_JOURNEYS, journeysForPreferredRole } from "@/lib/celeventic-guide/journeys";
import type { GuideRole } from "@/lib/celeventic-guide/types";
import { trackGuideEvent } from "@/lib/celeventic-guide/analytics";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeGuideRoleLabel,
  localizeStartHereJourney,
} from "@/lib/celeventic-guide/guide-chrome-i18n";
import { getCatalogBySlug } from "@/lib/celeventic-guide/catalog";
import { localizeGuestGuideCard } from "@/lib/celeventic-guide/guest-article-i18n";

function startHereSlugLabel(
  slug: string,
  t: (key: string, params?: Record<string, string | number>) => string
) {
  const entry = getCatalogBySlug(slug);
  if (!entry) return slug.replace(/-/g, " ");
  return localizeGuestGuideCard({ slug, title: entry.title, summary: entry.summary }, t).title;
}

export function StartHereJourneys({
  preferredRole,
  className,
}: {
  preferredRole?: GuideRole | null;
  className?: string;
}) {
  const { t } = useLocale();
  const journeys = journeysForPreferredRole(preferredRole).map((journey) => localizeStartHereJourney(journey, t));

  return (
    <section className={cn("space-y-4", className)} aria-labelledby="start-here-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="start-here-heading" className="font-display text-2xl font-semibold text-slate-900">
            {t("guide.start_here")}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {t("guide.start_pick_role")}
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {journeys.map((journey) => {
          const first = journey.slugs[0] ?? "how-celeventic-works";
          return (
            <Link
              key={journey.id}
              href={`/guide/${first}?journey=${journey.id}`}
              onClick={() => trackGuideEvent("guide_journey_start", { journey: journey.id, role: journey.role })}
              className={cn(
                "group rounded-2xl border border-slate-200/90 bg-white/85 p-4 transition",
                "hover:border-brand-300 hover:shadow-[0_10px_28px_rgba(11,138,131,0.1)]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                preferredRole === journey.role && "border-brand-400 ring-1 ring-brand-200"
              )}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                {localizeGuideRoleLabel(journey.role, t)}
              </p>
              <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 group-hover:text-brand-800">
                {journey.title}
              </h3>
              <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{journey.summary}</p>
              <p className="mt-3 inline-flex items-center text-sm font-semibold text-brand-800">
                {t("guide.start_begin")} <ArrowRight className="ml-1 h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </p>
              <ol className="mt-3 space-y-1 border-t border-slate-100 pt-3">
                {journey.slugs.slice(0, 4).map((slug, i) => (
                  <li key={slug} className="text-xs text-slate-400 truncate">
                    {i + 1}. {startHereSlugLabel(slug, t)}
                  </li>
                ))}
                {journey.slugs.length > 4 ? (
                  <li className="text-xs text-slate-400">{t("guide.start_more", { count: journey.slugs.length - 4 })}</li>
                ) : null}
              </ol>
            </Link>
          );
        })}
      </div>

      {START_HERE_JOURNEYS.length === 0 ? null : (
        <p className="text-xs text-slate-400">
          {t("guide.start_prefer")}
          <Link href="/guide/how-celeventic-works" className="text-brand-700 hover:underline">
            {t("guide.start_how")}
          </Link>
          .
        </p>
      )}
    </section>
  );
}
