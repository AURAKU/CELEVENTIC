"use client";

import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { Experience3EventCountdown } from "@/components/invitation/experience3/modules/event-countdown";
import { Experience3JourneyNote } from "@/components/invitation/experience3/modules/editorial-lockups";
import {
  Experience3LineupList,
  Experience3StageCue,
  Experience3TicketStub,
  Experience3VenuePanel,
} from "@/components/invitation/experience3/modules/feature-strips";
import { Experience3SectionReveal } from "@/components/invitation/experience3/modules/section-reveal";
import { IX3_CONCERT_NIGHT } from "@/lib/invitation/studio3/expanded-definitions";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3ConcertNightTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);
  const venue = [props.event.venueName, props.event.landmark].filter(Boolean).join(" · ") || localizeIx3Default("Venue TBA", t);
  const headliner = props.event.hostName || props.event.title;
  const support = props.event.title !== headliner ? props.event.title : null;

  const beats = [
    {
      label: localizeIx3Default("Doors", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    { label: localizeIx3Default("Stage", t), detail: venue },
    props.event.dressCode ? { label: localizeIx3Default("Look", t), detail: props.event.dressCode } : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  const lineup = [headliner, support, localizeIx3Default("Special guests", t)].filter(
    (value, index, arr): value is string => Boolean(value) && arr.indexOf(value) === index
  );

  return (
    <Experience3Shell
      {...props}
      definition={IX3_CONCERT_NIGHT}
      tone="dark"
      composition="concert"
      frameMode="ticket"
      headline={props.event.title}
      kicker={localizeIx3Default("Live performance", t)}
      welcomeEyebrow={localizeIx3Default("Floor access", t)}
      welcomeLede={localizeIx3Default("Your pass is ready—arrive early for soundcheck energy.", t)}
      hideDefaultMeta
      heroMode="center"
      customHero={
        <div style={{ display: "grid", gap: "0.55rem", justifyItems: "center", textAlign: "center" }}>
          <p className={styles.eyebrow} style={{ color: "rgba(255,255,255,0.78)" }}>
            {localizeIx3Default("Tonight only", t)}
          </p>
          <h1
            className={styles.title}
            style={{
              color: "#f8fafc",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              fontWeight: 700,
              fontSize: "clamp(1.45rem, 5vw, 2rem)",
              maxWidth: "18ch",
            }}
          >
            {props.event.title}
          </h1>
          <p className={styles.lede} style={{ color: "rgba(226,232,240,0.9)" }}>
            {headliner}
          </p>
          <p
            className={styles.eyebrow}
            style={{ color: "rgba(148,163,184,0.95)", letterSpacing: "0.28em" }}
          >
            {date.day} {date.month} · {venue}
          </p>
        </div>
      }
    >
      <Experience3SectionReveal>
        <Experience3TicketStub
          tone="dark"
          title={headliner}
          subtitle={localizeIx3Default("Admit one · live night", t)}
          meta={`${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""} · ${venue}`}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3StageCue
          tone="dark"
          doors={`${date.weekday}${date.time ? ` · ${date.time}` : ""}`}
          stage={venue}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3LineupList tone="dark" heading="On the bill" items={lineup.slice(0, 4)} />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <section aria-label={localizeIx3Default("Stage note", t)}>
          <p className={styles.note}>
            {localizeIx3Default("Lights down, bass up—this is a night-of experience, not a static poster. Follow the set timing, claim your spot on the floor, and keep your pass ready at the door.", t)}
          </p>
        </section>
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3EssentialsTimeline beats={beats} heading="Set timing" tone="dark" />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3EventCountdown
          startAtIso={props.event.startDateRaw}
          label="Showtime"
          tone="dark"
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3VenuePanel
          tone="dark"
          heading={localizeIx3Default("Venue", t)}
          venue={props.event.venueName}
          landmark={props.event.landmark}
          dressCode={props.event.dressCode}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3JourneyNote
          tone="dark"
          title="Night-of path"
          body="Scan the stub, check doors and stage cues, claim your admission reply, then present your QR at entry."
        />
      </Experience3SectionReveal>
    </Experience3Shell>
  );
}
