"use client";

import Link from "next/link";
import { LifeBuoy, Sparkles } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";

export function GuideFaqAccordion() {
  const { t } = useLocale();
  const FAQ = [
    {
      q: t("guide.faq_create_q"),
      a: (
        <>
          {t("guide.faq_create_a_before")}
          <Link href="/guide/create-an-event" className="text-brand-700 hover:underline">
            {t("guide.faq_create_link")}
          </Link>
          {t("guide.faq_create_a_after")}
        </>
      ),
    },
    {
      q: t("guide.faq_invite_q"),
      a: (
        <>
          {t("guide.faq_invite_a_before")}
          <Link href="/guide/add-guests" className="text-brand-700 hover:underline">
            {t("guide.faq_invite_link")}
          </Link>
          .
        </>
      ),
    },
    {
      q: t("guide.faq_received_q"),
      a: (
        <>
          {t("guide.faq_received_a_before")}
          <Link href="/guide/welcome-to-celeventic" className="text-brand-700 hover:underline">
            {t("guide.faq_received_link")}
          </Link>
          {t("guide.faq_received_a_after")}
        </>
      ),
    },
    {
      q: t("guide.faq_celeyou_q"),
      a: (
        <>
          {t("guide.faq_celeyou_a_before")}
          <Link href="/guide/celeyou" className="text-brand-700 hover:underline">
            CeleYou
          </Link>
          {t("guide.faq_celeyou_or")}
          <Link href="/guide/open-a-celeyou" className="text-brand-700 hover:underline">
            {t("guide.faq_open_celeyou")}
          </Link>
          {t("guide.faq_celeyou_a_after")}
        </>
      ),
    },
    {
      q: t("guide.faq_scan_q"),
      a: (
        <>
          {t("guide.faq_scan_a_before")}
          <Link href="/guide/scan-guest" className="text-brand-700 hover:underline">
            {t("guide.faq_scan_link")}
          </Link>
          .
        </>
      ),
    },
    {
      q: t("guide.faq_collab_q"),
      a: t("guide.faq_collab_a"),
    },
    {
      q: t("guide.faq_broken_q"),
      a: (
        <>
          {t("guide.faq_broken_a_before")}
          <span className="font-medium text-slate-700">{t("guide.support_customer")}</span>
          {t("guide.faq_broken_a_mid")}
          <a href="tel:+233595968686" className="text-brand-700 hover:underline font-medium">
            0595968686
          </a>
          {t("guide.faq_broken_a_care")}
          <a href="mailto:support@celeventic.com" className="text-brand-700 hover:underline">
            support@celeventic.com
          </a>
          .
        </>
      ),
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/90 p-6 sm:p-8 space-y-5" aria-label={t("guide.faq_aria")}>
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-brand-600" aria-hidden />
        <h2 className="font-display text-2xl font-semibold text-slate-900">{t("guide.faq_title")}</h2>
      </div>
      <div className="space-y-3">
        {FAQ.map((item) => (
          <details key={item.q} className="group rounded-xl border border-slate-100 p-4">
            <summary className="font-medium text-slate-900 cursor-pointer list-none flex items-center justify-between gap-3">
              <span>{item.q}</span>
              <LifeBuoy className="h-4 w-4 shrink-0 text-slate-400 group-open:text-brand-600" aria-hidden />
            </summary>
            <p className="text-sm text-slate-500 mt-3 leading-relaxed">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
