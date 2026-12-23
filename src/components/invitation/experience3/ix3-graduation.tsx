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
  Experience3AchievementStrip,
  Experience3DiplomaFrame,
  Experience3OrnamentRule,
  Experience3VenuePanel,
} from "@/components/invitation/experience3/modules/feature-strips";
import { Experience3SectionReveal } from "@/components/invitation/experience3/modules/section-reveal";
import { IX3_GRADUATION } from "@/lib/invitation/studio3/expanded-definitions";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3GraduationTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const graduate = props.event.hostName || props.event.title;
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);

  const beats = [
    {
      label: localizeIx3Default("Procession", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    props.event.venueName || props.event.landmark
      ? {
          label: localizeIx3Default("Hall", t),
          detail: [props.event.venueName, props.event.landmark].filter(Boolean).join(" · "),
        }
      : null,
    props.event.dressCode ? { label: localizeIx3Default("Attire", t), detail: props.event.dressCode } : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  return (
    <Experience3Shell
      {...props}
      definition={IX3_GRADUATION}
      tone="light"
      composition="academic"
      frameMode="folio"
      headline={props.event.title}
      kicker={localizeIx3Default("Commencement", t)}
      welcomeEyebrow={localizeIx3Default("Honored guest", t)}
      welcomeLede={localizeIx3Default("Stand with us as this chapter closes and the next begins.", t)}
      hideDefaultMeta
      heroMode="stacked"
      customHero={
        <div style={{ display: "grid", gap: "0.45rem", color: "#f8fafc" }}>
          <p className={styles.eyebrow} style={{ color: "rgba(248,250,252,0.82)" }}>
            {localizeIx3Default("Commencement", t)}
          </p>
          <p
            className={styles.lede}
            style={{
              margin: 0,
              color: "rgba(248,250,252,0.9)",
              fontStyle: "italic",
              letterSpacing: "0.02em",
            }}
          >
            {localizeIx3Default("Celebrating", t)}
          </p>
          <h1
            className={styles.title}
            style={{
              color: "#f8fafc",
              fontWeight: 500,
              letterSpacing: "0.01em",
              overflowWrap: "normal",
              wordBreak: "normal",
              hyphens: "manual",
              maxWidth: "18rem",
            }}
          >
            {graduate}
          </h1>
          <p className={styles.lede} style={{ margin: 0, color: "rgba(226,232,240,0.92)" }}>
            {localizeIx3Default("Achievement \u00b7 Progression \u00b7 Celebration", t)}
          </p>
        </div>
      }
    >
      <Experience3SectionReveal>
        <Experience3DiplomaFrame
          tone="light"
          title={graduate}
          lede={localizeIx3Default("Presented with pride on the occasion of commencement—years of study, sealed with honour.", t)}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3OrnamentRule tone="light" mark="❖" />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <section aria-label={localizeIx3Default("Milestone narrative", t)}>
          <p className={styles.note}>
            {props.invitation.message ||
              localizeIx3Default("This invitation marks a milestone earned—procession, recognition, and a gathering of the people who carried the journey.", t)}
          </p>
        </section>
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3AchievementStrip
          tone="light"
          items={[
            localizeIx3Default("Years of study, sealed with honour", t),
            localizeIx3Default("A procession of peers and mentors", t),
            localizeIx3Default("The first chapter of what comes next", t),
          ]}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3EssentialsTimeline beats={beats} heading="Ceremony order" tone="light" />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3VenuePanel
          tone="light"
          heading={localizeIx3Default("Hall", t)}
          venue={props.event.venueName}
          landmark={props.event.landmark}
          dressCode={props.event.dressCode}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3DateLockup
          tone="light"
          label="Ceremony"
          weekday={date.weekday}
          day={date.day}
          month={date.month}
          year={date.year}
          time={date.time}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3EventCountdown
          startAtIso={props.event.startDateRaw}
          label="Until commencement"
          tone="light"
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3JourneyNote
          tone="light"
          title="Guest journey"
          body="Read the citation, follow ceremony order, send your recognition reply, and keep your admission QR for the hall."
        />
      </Experience3SectionReveal>
    </Experience3Shell>
  );
}
