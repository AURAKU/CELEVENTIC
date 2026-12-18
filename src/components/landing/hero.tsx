"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMotto } from "@/components/brand/brand-motto";
import { useLocale } from "@/components/i18n/locale-provider";
import { ClientErrorBoundary } from "@/components/ui/client-error-boundary";

const HeroScene = dynamic(() => import("@/components/landing/hero-scene").then((m) => m.HeroScene), {
  ssr: false,
  loading: () => null,
});

export function Hero() {
  const { t } = useLocale();
  const reduceMotion = useReducedMotion();

  const copyMotion = reduceMotion
    ? undefined
    : { initial: { opacity: 1, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55 } };

  return (
    <section className="relative overflow-hidden bg-gradient-hero text-white">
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
        <motion.div className="min-w-0 max-w-2xl" {...copyMotion}>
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
        </motion.div>
      </div>
    </section>
  );
}
