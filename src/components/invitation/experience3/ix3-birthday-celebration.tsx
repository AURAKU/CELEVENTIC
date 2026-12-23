"use client";

import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { Experience3EventCountdown } from "@/components/invitation/experience3/modules/event-countdown";
import {
  Experience3DateLockup,
  Experience3JourneyNote,
} from "@/components/invitation/experience3/modules/editorial-lockups";
import {
  Experience3ChipRow,
  Experience3SoftCard,
  Experience3ToastList,
  Experience3VenuePanel,
} from "@/components/invitation/experience3/modules/feature-strips";
import { Experience3SectionReveal } from "@/components/invitation/experience3/modules/section-reveal";
import { IX3_BIRTHDAY_CELEBRATION } from "@/lib/invitation/studio3/expanded-definitions";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3BirthdayCelebrationTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const headline = props.event.title;
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);
  const celebrant = props.event.hostName || localizeIx3Default("the birthday star", t);

  const beats = [
    {
      label: localizeIx3Default("Doors open", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    props.event.venueName || props.event.landmark
      ? {
          label: localizeIx3Default("The place", t),
          detail: [props.event.venueName, props.event.landmark].filter(Boolean).join(" · "),
        }
      : null,
    props.event.dressCode ? { label: localizeIx3Default("The look", t), detail: props.event.dressCode } : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  return (
    <Experience3Shell
      {...props}
      definition={IX3_BIRTHDAY_CELEBRATION}
      tone="dark"
      composition="celebration"
      frameMode="bleed"
      headline={headline}
      kicker={localizeIx3Default("Milestone night", t)}
      welcomeEyebrow={localizeIx3Default("You're on the list", t)}
      welcomeLede={t("invite.ix3_dna_come_celebrate", { name: celebrant })}
      hideDefaultMeta
      heroMode="poster"
      customHero={
        <div style={{ display: "grid", gap: "0.5rem", color: "#faf5ff" }}>
          <p className={styles.eyebrow} style={{ color: "rgba(250,245,255,0.8)" }}>
            {localizeIx3Default("Milestone night", t)}
          </p>
          <h1
            className={styles.title}
            style={{
              color: "#faf5ff",
              fontFamily: "var(--ix3-heading, Georgia, serif)",
              fontWeight: 500,
              fontStyle: "italic",
              letterSpacing: "0.01em",
              maxWidth: "14ch",
            }}
          >
            {headline}
          </h1>
          <p className={styles.lede} style={{ color: "rgba(250,245,255,0.88)" }}>
            {t("invite.ix3_dna_birthday_hero", { name: celebrant })}
          </p>
        </div>
      }
    >
      <Experience3SectionReveal>
        <Experience3ChipRow
          tone="dark"
          chips={[localizeIx3Default("Toasts", t), localizeIx3Default("Playlist", t), localizeIx3Default("Midnight cake", t), localizeIx3Default("Photo booth", t)]}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <section
          aria-label={localizeIx3Default("Birthday reveal", t)}
          data-testid="ix3-birthday-reveal"
          style={{
            display: "grid",
            gap: "0.45rem",
            padding: "1.1rem 1rem",
            borderRadius: "1.35rem",
            border: "1px solid color-mix(in srgb, var(--ix3-accent) 45%, transparent)",
            background:
              "radial-gradient(circle at 20% 0%, color-mix(in srgb, var(--ix3-accent) 22%, transparent), transparent 55%)",
            textAlign: "center",
          }}
        >
          <p
            className={styles.eyebrow}
            style={{ margin: 0, letterSpacing: "0.32em", color: "rgba(250,245,255,0.72)" }}
          >
            {localizeIx3Default("Tonight's reveal", t)}
          </p>
          <p
            className={styles.title}
            style={{
              margin: 0,
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: "clamp(1.25rem, 4vw, 1.7rem)",
              color: "#faf5ff",
            }}
          >
            {t("invite.ix3_dna_night_for", { name: celebrant })}
          </p>
        </section>
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3SoftCard tone="dark" title={t("invite.ix3_dna_for_name", { name: celebrant })}>
          {props.invitation.message ||
            localizeIx3Default("This celebration is personal—toasts, dancing, and the kind of joy you only get once a year. Bring your energy and your favourite stories.", t)}
        </Experience3SoftCard>
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3ToastList
          tone="dark"
          items={[
            t("invite.ix3_dna_toast_for", { name: celebrant }),
            localizeIx3Default("Stories from the year that shaped this milestone", t),
            localizeIx3Default("Dancing until the playlist runs out", t),
          ]}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3VenuePanel
          tone="dark"
          heading="Where we meet"
          venue={props.event.venueName}
          landmark={props.event.landmark}
          dressCode={props.event.dressCode}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3DateLockup
          tone="dark"
          label="Party night"
          weekday={date.weekday}
          day={date.day}
          month={date.month}
          year={date.year}
          time={date.time}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3EssentialsTimeline beats={beats} heading="Night rhythm" tone="dark" />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3EventCountdown
          startAtIso={props.event.startDateRaw}
          label="Party starts in"
          tone="dark"
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3JourneyNote
          tone="dark"
          title="Guest journey"
          body="Step into the celebration, skim the toast list, RSVP with your party size, and keep your admission QR for the door."
        />
      </Experience3SectionReveal>
    </Experience3Shell>
  );
}
