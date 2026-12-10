"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Building2,
  Cake,
  Church,
  Flower2,
  GraduationCap,
  Heart,
  Music,
  PartyPopper,
  Presentation,
  Rocket,
  Sparkles,
  Tent,
} from "lucide-react";
import { EVENT_TYPES } from "@/lib/constants";
import { catalogBrowseHref } from "@/lib/invitation/catalog-event-type";
import { useLocale } from "@/components/i18n/locale-provider";

const EVENT_TYPE_KEYS: Record<string, string> = {
  WEDDING: "events.type_wedding",
  FUNERAL: "events.type_funeral",
  BIRTHDAY: "events.type_birthday",
  CONFERENCE: "events.type_conference",
  CHURCH_PROGRAM: "events.type_church",
  CORPORATE_EVENT: "events.type_corporate",
  CONCERT: "events.type_concert",
  FESTIVAL: "events.type_festival",
  SCHOOL_EVENT: "events.type_school",
  PRODUCT_LAUNCH: "events.type_launch",
  PRIVATE_EVENT: "events.type_private",
  CUSTOM: "events.type_custom",
};

const TYPE_ICONS: Record<string, LucideIcon> = {
  WEDDING: Heart,
  FUNERAL: Flower2,
  BIRTHDAY: Cake,
  CONFERENCE: Presentation,
  CHURCH_PROGRAM: Church,
  CORPORATE_EVENT: Building2,
  CONCERT: Music,
  FESTIVAL: Tent,
  SCHOOL_EVENT: GraduationCap,
  PRODUCT_LAUNCH: Rocket,
  PRIVATE_EVENT: PartyPopper,
  CUSTOM: Sparkles,
};

export function EventCategories() {
  const { t } = useLocale();

  return (
    <section id="categories" className="relative overflow-hidden bg-slate-950 py-12 text-white sm:py-16">
      <div className="absolute inset-0 grid-pattern opacity-10" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-6 max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t("landing.cat_title_1")}{" "}
            <span className="text-gradient-gold">{t("landing.cat_title_highlight")}</span>
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">{t("landing.cat_subtitle_long")}</p>
        </div>

        <ul className="grid grid-cols-3 gap-2 min-[520px]:grid-cols-4 md:grid-cols-6">
          {EVENT_TYPES.map((type) => {
            const Icon = TYPE_ICONS[type.value] ?? Sparkles;
            const name = t(EVENT_TYPE_KEYS[type.value]);
            return (
              <li key={type.value}>
                <Link
                  href={catalogBrowseHref(type.value)}
                  aria-label={`${t("landing.cat_browse")} ${name}`}
                  className="flex min-h-11 flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] px-2 py-3 text-center transition hover:border-brand-400/40 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70"
                >
                  <Icon className="h-5 w-5 text-brand-200" aria-hidden />
                  <span className="mt-1.5 text-balance text-xs font-semibold leading-snug text-white [overflow-wrap:normal]">
                    {name}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="mt-4 text-center">
          <Link
            href="/dashboard/events/create"
            className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-brand-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70"
          >
            {t("landing.cat_plan")}
          </Link>
        </p>
      </div>
    </section>
  );
}
