"use client";

import { useState } from "react";
import Link from "next/link";
import { EVENT_TYPES } from "@/lib/constants";
import {
  discoverDateParts,
  discoverOfferLabel,
  discoverPlaceLabel,
  discoverTicketCta,
  guestPageHref,
  ticketPageHref,
  type PublicDiscoverEvent,
} from "@/lib/discovery/public-event";
import { resolvePublicMediaUrl } from "@/lib/uploads/media-url";
import { EventPosterArt } from "@/components/discover/event-poster-art";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";
import styles from "@/components/discover/billboard.module.css";

const TYPE_LABELS = Object.fromEntries(EVENT_TYPES.map((item) => [item.value, item.label]));

export function AnnouncementCard({ event, index = 0 }: { event: PublicDiscoverEvent; index?: number }) {
  const { t, locale } = useLocale();
  const [coverFailed, setCoverFailed] = useState(false);
  const date = discoverDateParts(event.startDate, event.endDate, {
    locale,
    hasClock: event.startHasClock,
    timeZone: event.timeZone,
  });
  const place = discoverPlaceLabel(event);
  const typeLabel = localizeEventTypeLabel(
    event.eventType,
    TYPE_LABELS[event.eventType] ?? event.eventType.replace(/_/g, " "),
    t
  );
  const detail = event.description || t("discover.detail_fallback");
  const cover = event.coverImageUrl ? resolvePublicMediaUrl(event.coverImageUrl) : "";
  const showCover = Boolean(cover) && !coverFailed;
  const offer = discoverOfferLabel(event, t);
  const ticketCta = discoverTicketCta(event, t);
  const selling = event.ticketsSelling;

  return (
    <article
      data-event-slug={event.slug}
      data-tickets-selling={selling ? "true" : "false"}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={`${styles.rise} ${styles.announcement}`}
    >
      <div className={`event-cover-frame ${styles.announcementMedia}`}>
        {showCover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-top"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <EventPosterArt eventType={event.eventType} title={event.title} />
        )}
        <div className={styles.announcementMediaShade} aria-hidden />
        {event.isFeatured ? (
          <span className={styles.announcementFeatured}>{t("discover.featured")}</span>
        ) : null}
        <div className={styles.announcementDate}>
          <p className={styles.announcementMonth}>{date.month}</p>
          <p className={styles.announcementDay}>{date.day}</p>
          <p className={styles.announcementWeekday}>{date.weekday}</p>
        </div>
      </div>

      <div className={styles.announcementBody}>
        <p className={styles.announcementType}>{typeLabel}</p>
        <h3 className={styles.announcementTitle}>{event.title}</h3>
        <p className={styles.announcementMeta}>
          <span className={styles.announcementMetaLabel}>{t("discover.time_label")}</span>
          <span className={styles.announcementDot} aria-hidden>
            ·
          </span>
          {date.time}
        </p>
        <p className={styles.announcementMeta}>
          <span className={styles.announcementMetaLabel}>{t("discover.location_label")}</span>
          <span className={styles.announcementDot} aria-hidden>
            ·
          </span>
          {place || t("discover.location_tbd")}
        </p>
        <p className={styles.announcementDetail}>{detail}</p>
        {offer ? <p className={styles.announcementPrice}>{offer}</p> : null}
        <div className={styles.announcementActions}>
          {selling ? (
            <Link
              href={ticketPageHref(event)}
              aria-label={`${ticketCta} — ${event.title}`}
              className={`${styles.announcementTickets} ${styles.announcementPrimary}`}
            >
              {ticketCta}
            </Link>
          ) : null}
          <Link
            href={guestPageHref(event)}
            aria-label={`${t("discover.guest_page")} — ${event.title}`}
            className={selling ? styles.announcementGuest : `${styles.announcementGuest} ${styles.announcementPrimary}`}
          >
            {t("discover.guest_page")}
          </Link>
        </div>
      </div>
    </article>
  );
}
