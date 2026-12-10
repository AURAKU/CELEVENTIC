"use client";

import Link from "next/link";
import { ArrowRight, Heart, Palette, QrCode, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/i18n/locale-provider";

const HIGHLIGHTS = [
  { icon: Sparkles, title: "landing.invite_h1", desc: "landing.invite_h1_desc" },
  { icon: Heart, title: "landing.invite_h2", desc: "landing.invite_h2_desc" },
  { icon: QrCode, title: "landing.invite_h3", desc: "landing.invite_h3_desc" },
  { icon: Palette, title: "landing.invite_h4", desc: "landing.invite_h4_desc" },
] as const;

const MORE = [
  { href: "/discover", label: "landing.pill_tickets" },
  { href: "/#service-seating", label: "dashboard.nav_seating" },
  { href: "/#service-admission", label: "dashboard.nav_qr" },
  { href: "/#service-memory", label: "dashboard.nav_memory" },
  { href: "/marketplace", label: "landing.pill_marketplace" },
  { href: "/digital-cards", label: "landing.pill_cards" },
] as const;

export function InvitationExperience() {
  const { t } = useLocale();

  return (
    <section id="invitations" className="relative bg-white py-12 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-6 max-w-2xl text-center">
          <Badge className="mb-3" variant="secondary">
            <Sparkles className="mr-1 h-3.5 w-3.5" />
            {t("landing.invite_badge")}
          </Badge>
          <h2 className="section-heading">{t("landing.invite_title")}</h2>
          <p className="section-subheading mx-auto mt-2">{t("landing.invite_subtitle_long")}</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {HIGHLIGHTS.map((item) => (
            <div key={item.title} className="flex gap-3 rounded-2xl border border-slate-200/80 bg-[#FAF8F4] p-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{t(item.title)}</p>
                <p className="mt-0.5 text-sm leading-snug text-slate-600">{t(item.desc)}</p>
              </div>
            </div>
          ))}
        </div>

        <details className="mt-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-slate-900">
            {t("landing.cap_more")}
          </summary>
          <ul className="grid grid-cols-2 gap-1 pb-3 sm:grid-cols-3">
            {MORE.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-[#0B8A83] hover:underline"
                >
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </details>

        <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" asChild>
            <Link href="/invitations/catalogue">
              {t("landing.invite_explore_all")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/invitations/create/start">{t("landing.invite_create")}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
