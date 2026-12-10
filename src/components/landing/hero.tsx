"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMotto } from "@/components/brand/brand-motto";
import { useLocale } from "@/components/i18n/locale-provider";
import { ClientErrorBoundary } from "@/components/ui/client-error-boundary";
import { LANDING_DIRECTORY, PUBLIC_SHORTCUTS } from "@/components/landing/service-catalog";

const HeroScene = dynamic(() => import("@/components/landing/hero-scene").then((m) => m.HeroScene), {
  ssr: false,
  loading: () => null,
});

function HeroServicePanel({
  t,
}: {
  t: (key: string) => string;
}) {
  const shortcuts = PUBLIC_SHORTCUTS.map((id) => LANDING_DIRECTORY.find((item) => item.id === id)).filter(
    (item): item is NonNullable<typeof item> => Boolean(item?.exploreHref)
  );

  return (
    <div className="relative">
      <div className="relative rounded-2xl border border-white/30 bg-slate-950/75 p-4 shadow-[0_24px_60px_rgba(2,6,23,0.45)] sm:p-6">
        <div className="mb-4 h-px w-16 bg-gradient-to-r from-gold-300 to-transparent" aria-hidden />
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-200">
          {t("landing.hero_os_kicker")}
        </p>
        <p className="mt-2 text-lg font-semibold leading-snug text-white">{t("landing.hero_os_title")}</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-100">{t("landing.hero_os_support")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {shortcuts.map((item) => (
            <Link
              key={item.id}
              href={item.exploreHref!}
              className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-2 py-2.5 text-center transition hover:border-gold-300/70 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B8A83] text-white">
                <item.icon className={item.iconClassName ?? "h-4 w-4"} aria-hidden />
              </span>
              <span className="w-full px-0.5 text-[12px] font-semibold leading-tight tracking-tight text-white min-[380px]:text-[13px] min-[380px]:tracking-normal">
                {t(item.nameKey)}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  const { t } = useLocale();
  const reduceMotion = useReducedMotion();

  const copyMotion = reduceMotion
    ? undefined
    : { initial: { opacity: 1, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55 } };
  const panelMotion = reduceMotion
    ? undefined
    : { initial: { opacity: 1, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, delay: 0.12 } };

  return (
    <section className="relative overflow-hidden bg-gradient-hero text-white lg:min-h-app-viewport">
      {reduceMotion ? null : (
        <ClientErrorBoundary>
          <div className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-1/2 opacity-25 lg:block" aria-hidden>
            <HeroScene />
          </div>
        </ClientErrorBoundary>
      )}
      <div className="absolute inset-0 z-0 grid-pattern opacity-15 pointer-events-none" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-0 h-px bg-gradient-to-r from-transparent via-gold-300/70 to-transparent" aria-hidden />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pb-12 sm:pt-10 lg:px-8 lg:py-[clamp(2.25rem,5.5vh,7rem)]">
        <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-2 lg:gap-16">
          <motion.div className="min-w-0" {...copyMotion}>
            <BrandMotto size="xl" variant="hero" linked className="mb-4 sm:mb-6" />
            <h1 className="font-display max-w-full text-[clamp(1.85rem,5.4vw+0.55rem,4.15rem)] font-bold leading-[1.12] tracking-tight text-white text-balance">
              {t("landing.hero_title_1")}{" "}
              <span className="text-gradient-gold">{t("landing.hero_title_event")}</span>{" "}
              {t("landing.hero_title_2")}
            </h1>
            <p className="mt-5 max-w-xl text-[clamp(1.05rem,1.4vw+0.7rem,1.35rem)] leading-relaxed text-white/90">
              {t("landing.hero_platform")}
            </p>
            <div className="action-row mt-8 sm:mt-10 sm:max-w-xl">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/auth/register?intent=host">
                  {t("landing.hero_create_account")} <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/40 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
                asChild
              >
                <Link href="#services">{t("landing.hero_explore")}</Link>
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1 text-base text-slate-100">
              <span className="min-w-0 py-2 pr-2">{t("landing.hero_guest_lead")}</span>
              <Link
                href="/auth/register?intent=guest"
                className="inline-flex min-h-11 items-center whitespace-nowrap px-2 font-semibold text-gold-200 hover:text-gold-100 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
              >
                {t("landing.hero_guest_cta")}
              </Link>
              <Link
                href="/auth/login"
                className="inline-flex min-h-11 items-center whitespace-nowrap px-2 font-medium text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
              >
                {t("common.sign_in")}
              </Link>
              <Link
                href="/auth/register?intent=vendor"
                className="inline-flex min-h-11 items-center whitespace-nowrap px-2 font-medium text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
              >
                {t("landing.hero_vendor_cta")}
              </Link>
            </div>
          </motion.div>

          <motion.div {...panelMotion}>
            <HeroServicePanel t={t} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
