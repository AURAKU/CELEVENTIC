"use client";

import { useState } from "react";
import { InvitationRsvpPanel } from "@/components/invitation/shared/invitation-rsvp-panel";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./luxury-fashion-flagship.module.css";

const DEFAULT_HEADING = "Will we see you?";
const DEFAULT_LEDE = "Yes, maybe, or unable to attend, we will keep your place with care.";
const DEFAULT_ACCEPT = "Yes. I'll be there";

export function FashionRsvpScene({
  invitationId,
  uniqueLink,
  guestId,
  guestName,
  partyAllowance,
  initialRsvpStatus,
  initialAttendingCount,
  heading,
  acceptedLabel,
  lede,
  visitDayOptions,
  onStarted,
  onCompleted,
}: {
  invitationId: string;
  uniqueLink?: string;
  guestId?: string;
  guestName?: string;
  partyAllowance?: number;
  initialRsvpStatus?: "ACCEPTED" | "DECLINED" | "MAYBE" | null;
  initialAttendingCount?: number | null;
  heading: string;
  acceptedLabel: string;
  lede?: string;
  visitDayOptions?: { id: string; label: string }[];
  onStarted?: () => void;
  onCompleted?: () => void;
}) {
  const { t } = useLocale();
  const days = visitDayOptions?.filter((day) => day.id && day.label) ?? [];
  const [visitDay, setVisitDay] = useState<string | null>(null);
  const headingCopy =
    !heading.trim() || heading.trim() === DEFAULT_HEADING
      ? t("invite.fashion_rsvp_heading")
      : heading;
  const ledeCopy =
    !lede?.trim() || lede.trim() === DEFAULT_LEDE ? t("invite.fashion_rsvp_lede") : lede;
  const acceptCopy =
    !acceptedLabel.trim() || acceptedLabel.trim() === DEFAULT_ACCEPT
      ? t("invite.fashion_rsvp_accept")
      : acceptedLabel;

  return (
    <div data-testid="fashion-rsvp" onFocusCapture={onStarted}>
      <p className={styles.kicker}>{t("invite.fashion_your_reply")}</p>
      <h2 className={styles.heading}>{headingCopy}</h2>
      <p className={styles.lede}>{ledeCopy}</p>
      {days.length ? (
        <fieldset className={styles.visitField} data-testid="fashion-visit-day">
          <legend>{t("invite.fashion_visit_date")}</legend>
          <div className={styles.visitRow} role="radiogroup" aria-label={t("invite.fashion_visit_date")}>
            {days.map((day) => (
              <button
                key={day.id}
                type="button"
                role="radio"
                aria-checked={visitDay === day.id}
                className={`${styles.cta} ${visitDay === day.id ? styles.ctaSolid : ""}`}
                onClick={() => {
                  onStarted?.();
                  setVisitDay(day.id);
                }}
              >
                {day.label}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className={styles.rsvpWrap} onClick={onStarted}>
        <InvitationRsvpPanel
          invitationId={invitationId}
          uniqueLink={uniqueLink}
          guestId={guestId}
          guestName={guestName}
          partyAllowance={partyAllowance}
          initialRsvpStatus={initialRsvpStatus}
          initialAttendingCount={initialAttendingCount}
          variant="fashion"
          showEmail={false}
          showPhone={false}
          accentColor="#9A7A48"
          choiceLabels={{
            accepted: acceptCopy,
            maybe: t("invite.fashion_rsvp_maybe"),
            declined: t("invite.fashion_rsvp_decline"),
          }}
          guestMessage={visitDay ? `VISIT_DAY:${visitDay}` : undefined}
          successCopy={t("invite.fashion_rsvp_success")}
          onSubmitted={() => onCompleted?.()}
        />
      </div>
    </div>
  );
}
