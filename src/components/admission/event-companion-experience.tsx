"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeGiftDefault } from "@/lib/gifts/gift-i18n";
import {
  companionFontStyles,
  type CompanionTheme,
} from "@/lib/admission/event-companion-theme";
import {
  displayContactPhone,
  normalizeCallablePhone,
} from "@/lib/admission/contact-phone";
import {
  type PartySeat,
  type SeatingContinuity,
} from "@/lib/admission/seating-continuity";
import { resolveCompanionPlace } from "@/lib/admission/event-companion";
import { EVENT_TIME_ZONE } from "@/lib/constants";
import type { ResolvedFeature } from "@/lib/invitation-features/registry";
import { invitationFontVars } from "@/lib/invitation-fonts";
import { parseWeddingMenuBody } from "@/lib/invitation/wedding-board";
import { GuestSeatingCard } from "@/components/seating/guest-seating-card";
import { cn } from "@/lib/utils";
import type { InvitationDesignConfig } from "@/types/invitation-design";

export type EventCompanionExperienceProps = {
  theme: CompanionTheme;
  eventTitle: string;
  guestName: string | null;
  seat: { tableNumber: string; seatLabel: string | null; zone: string | null } | null;
  showSeat: boolean;
  /** Every allocated seat on this invitation, shown after admit. */
  partySeats?: PartySeat[];
  continuity: SeatingContinuity | null;
  features: ResolvedFeature[];
  event: {
    startDate: Date | string;
    contactPhone: string | null;
  };
  memoryUploadUrl: string | null;
  memoryAlbumUrl: string | null;
  giftUrl: string | null;
  giftTitle: string | null;
  /** Companion TAKE PART secondary line under the gift title. */
  giftTeaser?: string | null;
  giftHeadline?: string | null;
  giftCtaLabel?: string | null;
  giftOptionalNote?: string | null;
  inviteHref: string;
  /** Optional menu copy for in-event dining guidance. */
  menuBody?: string | null;
  menuUrl?: string | null;
};

/** Same timezone + clock as live invitations (Africa/Accra, 12-hour). */
function dateLocaleTag(locale: string) {
  if (locale === "zh") return "zh-CN";
  if (locale === "fr") return "fr-FR";
  return "en-GB";
}

function formatEventWhen(
  startDate: Date | string,
  locale: string,
  atLabel: (date: string, time: string) => string
): string {
  const raw = typeof startDate === "string" ? startDate : startDate.toISOString();
  const instant = new Date(raw);
  if (Number.isNaN(instant.getTime())) return "";
  try {
    const tag = dateLocaleTag(locale);
    const weekday = instant.toLocaleString(tag, { timeZone: EVENT_TIME_ZONE, weekday: "long" });
    const day = instant.toLocaleString(tag, { timeZone: EVENT_TIME_ZONE, day: "numeric" });
    const month = instant.toLocaleString(tag, { timeZone: EVENT_TIME_ZONE, month: "long" });
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: EVENT_TIME_ZONE,
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    }).formatToParts(instant);
    const hour = Number(clock.find((p) => p.type === "hour")?.value ?? "0");
    const minute = Number(clock.find((p) => p.type === "minute")?.value ?? "0");
    const dateLabel = `${weekday} ${day} ${month}`;
    // Date-only events are stored at midnight; omit a misleading clock.
    if (hour === 0 && minute === 0) return dateLabel;
    const time = new Intl.DateTimeFormat(tag, {
      timeZone: EVENT_TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: locale !== "zh",
    }).format(instant);
    return atLabel(dateLabel, time);
  } catch {
    return "";
  }
}

function SectionRule({ color }: { color: string }) {
  return (
    <div
      className="mx-auto h-px w-20"
      style={{
        background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
      }}
      aria-hidden
    />
  );
}

/**
 * Post-admission companion. Themed to the live invitation.
 * Shown only after a successful gate admission (QR or manual code).
 */
export function EventCompanionExperience({
  theme,
  eventTitle,
  guestName,
  seat,
  showSeat,
  partySeats = [],
  continuity,
  features,
  event,
  memoryUploadUrl,
  memoryAlbumUrl,
  giftUrl,
  giftTitle,
  giftTeaser = null,
  giftHeadline = null,
  giftCtaLabel = null,
  giftOptionalNote = null,
  inviteHref,
  menuBody = null,
  menuUrl = null,
}: EventCompanionExperienceProps) {
  const { t, locale } = useLocale();
  const { colors } = theme;
  const fonts = companionFontStyles(theme.fonts);
  const enabled = (key: ResolvedFeature["key"]) =>
    features.some((f) => f.key === key && f.enabled);
  const contactPhoneDisplay = displayContactPhone(event.contactPhone);
  const callablePhone = normalizeCallablePhone(event.contactPhone);
  const showHelp = enabled("GUEST_HELP") && Boolean(callablePhone);
  const showProgramme =
    (enabled("LIVE_PROGRAMME") || theme.programmeItems.length > 0) &&
    theme.programmeItems.length > 0;
  const menuCopy = (menuBody ?? "").trim() || (theme.menuBody ?? "").trim();
  const menuSections = parseWeddingMenuBody(menuCopy);
  const showMenu = Boolean(menuCopy || menuUrl);
  const whenLabel = formatEventWhen(event.startDate, locale, (date, time) =>
    t("invite.companion_at", { date, time })
  );
  const localizedGiftHeadline = localizeGiftDefault(giftHeadline, t);
  const localizedGiftTitle = localizeGiftDefault(giftTitle, t);
  const localizedGiftTeaser = localizeGiftDefault(giftTeaser, t);
  const localizedGiftCta = localizeGiftDefault(giftCtaLabel, t);
  const localizedGiftNote = localizeGiftDefault(giftOptionalNote, t);
  const firstName = guestName?.trim().split(/\s+/)[0] ?? null;

  const { place: displaySeat, allocatedSeats } = resolveCompanionPlace(
    seat,
    partySeats,
    continuity
  );
  const extraPartySeats = displaySeat
    ? allocatedSeats.filter(
        (s) =>
          !(
            s.tableNumber === displaySeat.tableNumber &&
            (s.seatLabel ?? "") === (displaySeat.seatLabel ?? "")
          )
      )
    : allocatedSeats;

  const cssVars = {
    ["--ec-primary" as string]: colors.primary,
    ["--ec-secondary" as string]: colors.secondary,
    ["--ec-accent" as string]: colors.accent,
    ["--ec-bg" as string]: colors.background,
    ["--ec-text" as string]: colors.text,
    ["--ec-heading" as string]: fonts.heading,
    ["--ec-script" as string]: fonts.script,
    ["--ec-body" as string]: fonts.body,
    ["--ec-eyebrow" as string]: fonts.eyebrow,
  };

  return (
    <div
      className={cn(invitationFontVars, "relative min-h-app-viewport overflow-x-hidden safe-area-pb")}
      style={{
        ...cssVars,
        color: colors.text,
        backgroundColor: colors.background,
        fontFamily: fonts.body,
      }}
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {theme.backgroundImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={theme.backgroundImageUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-[0.18] saturate-[0.8]"
          />
        ) : null}
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 90% 55% at 50% -10%, ${theme.accentWash}, transparent 70%),
              radial-gradient(ellipse 70% 50% at 100% 100%, ${colors.accent}18, transparent 55%),
              linear-gradient(180deg, ${theme.paperWash} 0%, ${colors.background} 42%, ${colors.background} 100%)
            `,
          }}
        />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[540px] md:max-w-2xl flex-col px-5 pb-[max(5rem,env(safe-area-inset-bottom))] pt-[max(3.5rem,env(safe-area-inset-top))] sm:px-7 sm:pt-20">
        <header className="text-center">
          <p
            className="text-xs uppercase tracking-[0.38em] sm:text-sm"
            style={{ color: colors.secondary, fontFamily: fonts.eyebrow, fontWeight: 600 }}
          >
            {t("invite.companion_arrived")}
          </p>
          <h1
            className="mt-5 text-[2.85rem] leading-[1.05] sm:text-[3.5rem]"
            style={{ color: colors.primary, fontFamily: fonts.script, fontWeight: 400 }}
          >
            {firstName ? t("invite.welcome", { name: firstName }) : t("invite.welcome_plain")}
          </h1>
          <SectionRule color={colors.secondary} />
          <p
            className="mt-6 text-2xl leading-snug sm:text-3xl"
            style={{ color: colors.primary, fontFamily: fonts.heading, fontWeight: 600 }}
          >
            {eventTitle}
          </p>
          {whenLabel ? (
            <p
              className="mt-3 text-sm uppercase tracking-[0.18em] sm:text-base"
              style={{
                color: colors.text,
                opacity: 0.78,
                fontFamily: fonts.eyebrow,
                fontWeight: 600,
              }}
            >
              {whenLabel}
            </p>
          ) : null}
          <p
            className="mx-auto mt-6 max-w-md text-base leading-relaxed sm:text-lg"
            style={{ opacity: 0.92, fontWeight: 500 }}
          >
            {t("invite.companion_lede")}
          </p>
        </header>

        {showSeat ? (
          <section className="mt-12" aria-labelledby="ec-seat-heading">
            <h2 id="ec-seat-heading" className="sr-only">
              {t("invite.companion_place")}
            </h2>
            <GuestSeatingCard
              design={
                {
                  layout: theme.layout,
                  colors: theme.colors,
                  fonts: theme.fonts,
                } as InvitationDesignConfig
              }
              guestName={guestName ?? t("invite.companion_guest")}
              tableNumber={displaySeat?.tableNumber}
              seatLabel={displaySeat?.seatLabel}
              zone={displaySeat?.zone}
              members={allocatedSeats.map((s) => ({
                id: s.guestId,
                name: s.guestName,
                seatLabel: s.seatLabel,
                admitted: s.admitted,
              }))}
              allowance={Math.max(
                1,
                allocatedSeats.length + (continuity?.unseatedCount ?? 0),
                (continuity?.revealed.length ?? 0) +
                  (continuity?.reserved.length ?? 0) +
                  (continuity?.unseatedCount ?? 0)
              )}
              admittedCount={
                continuity?.revealed.length ??
                allocatedSeats.filter((s) => s.admitted).length
              }
              isPortal
              settings={{ revealMode: "immediate" }}
              className="mx-auto max-w-lg text-left shadow-[0_24px_60px_-36px_var(--ec-primary)]"
            />
            {extraPartySeats.length > 0 ? (
              <ul className="mx-auto mt-4 max-w-lg space-y-2 text-left text-sm" style={{ color: colors.primary }}>
                {extraPartySeats.map((s) => (
                  <li key={s.guestId}>
                    <span className="font-semibold">{s.guestName}</span>
                    <span style={{ opacity: 0.8 }}>
                      {s.seatLabel ? ` · ${t("invite.companion_seat_n", { seat: s.seatLabel })}` : ""}
                      {s.admitted ? ` · ${t("invite.companion_arrived_seat")}` : ` · ${t("invite.companion_awaiting")}`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {showProgramme ? (
          <section className="mt-14" aria-labelledby="ec-programme-heading">
            <h2
              id="ec-programme-heading"
              className="text-center text-xs uppercase tracking-[0.32em] sm:text-sm"
              style={{ color: colors.secondary, fontFamily: fonts.eyebrow, fontWeight: 600 }}
            >
              {t("invite.companion_programme")}
            </h2>
            <SectionRule color={`${colors.secondary}99`} />
            <ol className="mt-7 space-y-0">
              {theme.programmeItems.map((item, index) => (
                <li
                  key={item.id || `${item.time}-${item.title}`}
                  className="grid grid-cols-[5rem_1fr] gap-3 border-t py-5 first:border-t-0"
                  style={{ borderColor: `${colors.secondary}28` }}
                >
                  <span
                    className="pt-0.5 text-sm tabular-nums tracking-wide sm:text-base"
                    style={{
                      color: colors.secondary,
                      fontFamily: fonts.eyebrow,
                      fontWeight: 600,
                    }}
                  >
                    {item.time || `${index + 1}`.padStart(2, "0")}
                  </span>
                  <div>
                    <p
                      className="text-lg leading-snug sm:text-xl"
                      style={{
                        color: colors.primary,
                        fontFamily: fonts.heading,
                        fontWeight: 600,
                      }}
                    >
                      {item.title}
                    </p>
                    {item.description ? (
                      <p className="mt-1.5 text-base leading-relaxed" style={{ opacity: 0.8 }}>
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {showMenu ? (
          <section className="mt-14 text-center" aria-labelledby="ec-menu-heading">
            <h2
              id="ec-menu-heading"
              className="text-xs uppercase tracking-[0.32em] sm:text-sm"
              style={{ color: colors.secondary, fontFamily: fonts.eyebrow, fontWeight: 600 }}
            >
              {t("invite.companion_menu")}
            </h2>
            <SectionRule color={`${colors.secondary}99`} />
            {menuSections.length > 0 ? (
              <div className="mx-auto mt-6 max-w-md text-center">
                {menuSections.map((section, sectionIndex) => (
                  <div
                    key={section.heading || `menu-${sectionIndex}`}
                    className={sectionIndex === 0 ? "" : "mt-7"}
                  >
                    {section.heading ? (
                      <p
                        className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.32em] sm:text-xs"
                        style={{ color: colors.secondary, fontFamily: fonts.eyebrow }}
                      >
                        {section.heading}
                      </p>
                    ) : null}
                    <ul className="space-y-1">
                      {section.dishes.map((dish) => (
                        <li
                          key={dish}
                          className="text-lg italic leading-snug sm:text-xl"
                          style={{ color: colors.primary, fontFamily: fonts.body, fontWeight: 500 }}
                        >
                          {dish}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : menuCopy ? (
              <p
                className="mx-auto mt-6 max-w-md whitespace-pre-line text-base leading-relaxed sm:text-lg"
                style={{ color: colors.primary, fontWeight: 500 }}
              >
                {menuCopy}
              </p>
            ) : null}
            {menuUrl ? (
              <Link
                href={menuUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 inline-flex min-h-[48px] items-center justify-center rounded-full px-8 text-xs uppercase tracking-[0.2em] transition-transform active:scale-[0.98] sm:text-sm"
                style={{
                  background: colors.secondary,
                  color: colors.background,
                  fontFamily: fonts.eyebrow,
                  fontWeight: 600,
                }}
              >
                {t("invite.view_full_menu")}
              </Link>
            ) : null}
          </section>
        ) : null}

        {(enabled("MEMORY_VAULT") && (memoryUploadUrl || memoryAlbumUrl)) ||
        (enabled("GIFT_WALLET") && giftUrl) ||
        showHelp ? (
          <section className="mt-14" aria-labelledby="ec-actions-heading">
            <h2
              id="ec-actions-heading"
              className="text-center text-xs uppercase tracking-[0.32em] sm:text-sm"
              style={{ color: colors.secondary, fontFamily: fonts.eyebrow, fontWeight: 600 }}
            >
              {t("invite.companion_take_part")}
            </h2>
            <SectionRule color={`${colors.secondary}99`} />
            <div className="mt-7 flex flex-col gap-3.5">
              {enabled("MEMORY_VAULT") && memoryUploadUrl ? (
                <Link
                  href={memoryUploadUrl}
                  className="flex min-h-[56px] items-center justify-between rounded-2xl px-5 py-3.5 transition-colors"
                  style={{
                    background: theme.accentWash,
                    border: `1px solid ${colors.secondary}35`,
                  }}
                >
                  <span>
                    <span
                      className="block text-xs uppercase tracking-[0.2em] sm:text-sm"
                      style={{
                        color: colors.secondary,
                        fontFamily: fonts.eyebrow,
                        fontWeight: 600,
                      }}
                    >
                      {t("invite.memory_vault")}
                    </span>
                    <span
                      className="mt-1 block text-base sm:text-lg"
                      style={{ color: colors.primary, fontWeight: 500 }}
                    >
                      {t("invite.companion_add_media")}
                    </span>
                  </span>
                  <span style={{ color: colors.secondary }} aria-hidden>
                    →
                  </span>
                </Link>
              ) : null}
              {enabled("MEMORY_VAULT") && memoryAlbumUrl ? (
                <Link
                  href={memoryAlbumUrl}
                  className="flex min-h-[56px] items-center justify-between rounded-2xl px-5 py-3.5"
                  style={{
                    background: `${colors.primary}08`,
                    border: `1px solid ${colors.secondary}28`,
                  }}
                >
                  <span>
                    <span
                      className="block text-xs uppercase tracking-[0.2em] sm:text-sm"
                      style={{
                        color: colors.secondary,
                        fontFamily: fonts.eyebrow,
                        fontWeight: 600,
                      }}
                    >
                      {t("invite.companion_live_album")}
                    </span>
                    <span
                      className="mt-1 block text-base sm:text-lg"
                      style={{ color: colors.primary, fontWeight: 500 }}
                    >
                      {t("invite.companion_view_memories")}
                    </span>
                  </span>
                  <span style={{ color: colors.secondary }} aria-hidden>
                    →
                  </span>
                </Link>
              ) : null}
              {enabled("GIFT_WALLET") && giftUrl ? (
                <Link
                  href={giftUrl}
                  className="block rounded-2xl px-5 py-5 transition-colors"
                  style={{
                    background: `linear-gradient(145deg, ${theme.accentWash}, ${colors.background})`,
                    border: `1px solid ${colors.secondary}40`,
                    boxShadow: `0 18px 40px -32px ${colors.primary}`,
                  }}
                  data-testid="companion-gift-card"
                >
                  <span
                    className="block text-xs font-bold uppercase tracking-[0.22em] sm:text-sm"
                    style={{
                      color: colors.primary,
                      fontFamily: fonts.eyebrow,
                    }}
                  >
                    {localizedGiftHeadline || t("gift.companion_heart")}
                  </span>
                  <span
                    className="mt-2 block text-lg font-bold leading-snug sm:text-xl"
                    style={{ color: colors.primary, fontFamily: fonts.heading }}
                  >
                    {localizedGiftTitle || t("invite.send_gift")}
                  </span>
                  <span
                    className="mt-2 block text-sm leading-relaxed sm:text-base"
                    style={{ color: colors.text, opacity: 0.92 }}
                  >
                    {localizedGiftTeaser || t("gift.teaser_couple")}
                  </span>
                  <span
                    className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-full px-5 text-sm font-bold"
                    style={{
                      background: colors.primary,
                      color: colors.background,
                    }}
                  >
                    {localizedGiftCta || t("invite.send_gift")}
                  </span>
                  <span
                    className="mt-3 block text-xs font-semibold uppercase tracking-[0.14em]"
                    style={{ color: colors.secondary }}
                  >
                    {localizedGiftNote || t("gift.companion_optional")}
                  </span>
                </Link>
              ) : null}
              {showHelp && callablePhone ? (
                <a
                  href={`tel:${callablePhone}`}
                  className="flex min-h-[56px] items-center justify-between rounded-2xl px-5 py-3.5"
                  style={{
                    background: `${colors.primary}08`,
                    border: `1px solid ${colors.secondary}28`,
                  }}
                >
                  <span>
                    <span
                      className="block text-xs uppercase tracking-[0.2em] sm:text-sm"
                      style={{
                        color: colors.secondary,
                        fontFamily: fonts.eyebrow,
                        fontWeight: 600,
                      }}
                    >
                      {t("invite.companion_need_help")}
                    </span>
                    <span
                      className="mt-1 block text-base sm:text-lg"
                      style={{ color: colors.primary, fontWeight: 500 }}
                    >
                      {t("invite.companion_call_host", { phone: contactPhoneDisplay })}
                    </span>
                  </span>
                  <span style={{ color: colors.secondary }} aria-hidden>
                    →
                  </span>
                </a>
              ) : null}
            </div>
          </section>
        ) : null}

        <footer className="mt-16 text-center">
          <Link
            href={inviteHref}
            className="text-xs uppercase tracking-[0.24em] underline-offset-4 hover:underline sm:text-sm"
            style={{ color: colors.secondary, fontFamily: fonts.eyebrow, fontWeight: 600 }}
          >
            {t("invite.companion_view_invite")}
          </Link>
        </footer>
      </div>
    </div>
  );
}
