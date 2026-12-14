"use client";

import Link from "next/link";
import { EVENT_TYPES } from "@/lib/constants";
import {
  discoverDateParts,
  discoverPlaceLabel,
  guestPageHref,
  ticketPageHref,
  type PublicDiscoverEvent,
} from "@/lib/discovery/public-event";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "@/components/discover/billboard.module.css";

const TYPE_LABELS = Object.fromEntries(EVENT_TYPES.map((item) => [item.value, item.label]));

export function AnnouncementCard({ event, index = 0 }: { event: PublicDiscoverEvent; index?: number }) {
  const { t } = useLocale();
  const date = discoverDateParts(event.startDate, event.endDate);
  const place = discoverPlaceLabel(event);
  const typeLabel = TYPE_LABELS[event.eventType] ?? event.eventType.replace(/_/g, " ");
  const detail = event.description || t("discover.detail_fallback");

  return (
    <article
      data-event-slug={event.slug}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={`${styles.rise} group flex h-full gap-4 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-[#0B8A83]/35 hover:shadow-[0_16px_36px_rgba(11,138,131,0.12)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-5`}
    >
      <div className="flex w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-2xl bg-[#0f2744] px-2 py-3 text-center text-white">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9ee8e2]">{date.month}</p>
        <p className="font-display text-3xl font-bold leading-none">{date.day}</p>
        <p className="mt-1 text-[10px] uppercase tracking-wide text-white/70">{date.weekday}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B8A83]">{typeLabel}</p>
        <h3 className="mt-1 font-display text-xl font-semibold tracking-tight text-[#0f172a]">{event.title}</h3>
        <p className="mt-2 text-sm text-slate-600">
          <span className="font-semibold text-slate-800">{t("discover.time_label")}</span>
          <span className="mx-1.5 text-slate-300">·</span>
          {date.time}
        </p>
        <p className="mt-1 text-sm text-slate-600">
          <span className="font-semibold text-slate-800">{t("discover.location_label")}</span>
          <span className="mx-1.5 text-slate-300">·</span>
          {place || t("discover.location_tbd")}
        </p>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">{detail}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={guestPageHref(event)}
            aria-label={`${t("discover.guest_page")} — ${event.title}`}
            className="inline-flex min-h-10 items-center rounded-xl border border-[#0B8A83]/30 px-3 text-sm font-semibold text-[#075a54] transition hover:bg-[#0B8A83]/10"
          >
            {t("discover.guest_page")}
          </Link>
          {event.ticketsSelling ? (
            <Link
              href={ticketPageHref(event)}
              aria-label={`${t("discover.get_tickets")} — ${event.title}`}
              className="inline-flex min-h-10 items-center rounded-xl bg-[#0B8A83] px-3 text-sm font-semibold text-white transition hover:bg-[#097068]"
            >
              {t("discover.get_tickets")}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
