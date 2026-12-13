"use client";

import Link from "next/link";
import { PublicEventCard } from "@/components/discover/public-event-card";
import { useLocale } from "@/components/i18n/locale-provider";
import type { PublicDiscoverEvent } from "@/lib/discovery/public-event";

export function HomeFeaturedView({ events }: { events: PublicDiscoverEvent[] }) {
  const { t } = useLocale();

  return (
    <section className="bg-[#140e08] text-[#f6efe2]" aria-labelledby="home-stage-title">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <h2 id="home-stage-title" className="font-display text-2xl font-semibold tracking-tight text-[#f6efe2] sm:text-3xl">
          {t("landing.home_stage_title")}
        </h2>

        {events.length > 0 ? (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-[#e8c27a]">{t("landing.home_featured")}</h3>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event, index) => (
                <li key={event.id}>
                  <PublicEventCard event={event} priority={index === 0} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          <li>
            <Link
              href="/invitations/catalogue"
              className="flex min-h-16 flex-col justify-center rounded-2xl border border-[#e8c27a]/30 bg-white/5 px-4 py-3 transition-colors motion-reduce:transition-none hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8c27a]"
            >
              <span className="text-base font-semibold">{t("landing.home_templates_title")}</span>
              <span className="mt-1 text-sm text-[#f6efe2]/80">{t("landing.home_templates_note")}</span>
            </Link>
          </li>
          <li>
            <Link
              href="/marketplace"
              className="flex min-h-16 flex-col justify-center rounded-2xl border border-[#e4d5bf]/25 bg-white/5 px-4 py-3 transition-colors motion-reduce:transition-none hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8c27a]"
            >
              <span className="text-base font-semibold">{t("landing.home_market_title")}</span>
              <span className="mt-1 text-sm text-[#f6efe2]/80">{t("landing.home_market_note")}</span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
