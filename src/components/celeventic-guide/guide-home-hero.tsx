"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";

export function GuideHomeHero() {
  const { t } = useLocale();
  return (
    <header className="max-w-3xl space-y-4">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-700">
        {t("guide.home_kicker")}
      </p>
      <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900 tracking-tight">
        CELEVENTIC GUIDE
      </h1>
      <p className="text-lg text-slate-600 leading-relaxed">{t("guide.home_lede")}</p>
      <Link
        href="/guide/how-celeventic-works"
        className="inline-flex text-sm font-semibold text-brand-800 hover:underline"
      >
        {t("guide.home_see_how")}
      </Link>
    </header>
  );
}
