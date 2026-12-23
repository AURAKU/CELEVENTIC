"use client";

import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { Experience3EventCountdown } from "@/components/invitation/experience3/modules/event-countdown";
import {
  Experience3DateLockup,
  Experience3JourneyNote,
  Experience3NameStack,
} from "@/components/invitation/experience3/modules/editorial-lockups";
import {
  Experience3BlessingSeal,
  Experience3CeremonyChapters,
  Experience3CoupleCard,
  Experience3OrnamentRule,
  Experience3VenuePanel,
} from "@/components/invitation/experience3/modules/feature-strips";
import { Experience3SectionReveal } from "@/components/invitation/experience3/modules/section-reveal";
import { IX3_HERITAGE_MARRIAGE } from "@/lib/invitation/studio3/expanded-definitions";
import {
  coupleMonogramInitials,
  parseCoupleNames,
} from "@/lib/invitation-templates";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3HeritageMarriageTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const { name1, name2 } = parseCoupleNames(props.event.title, props.event.hostName);
  const headline = name2 ? `${name1} & ${name2}` : props.event.title;
  const monogram = coupleMonogramInitials(name1, name2);
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);

  const beats = [
    {
      label: localizeIx3Default("Ceremony", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    props.event.venueName || props.event.landmark
      ? {
          label: localizeIx3Default("Gathering place", t),
          detail: [props.event.venueName, props.event.landmark].filter(Boolean).join(" · "),
        }
      : null,
    props.event.dressCode ? { label: localizeIx3Default("Traditional attire", t), detail: props.event.dressCode } : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  return (
    <Experience3Shell
      {...props}
      definition={IX3_HERITAGE_MARRIAGE}
      tone="light"
      composition="heritage"
      frameMode="folio"
      headline={headline}
      monogram={monogram}
      kicker={localizeIx3Default("In the tradition of our families", t)}
      welcomeEyebrow={localizeIx3Default("Blessed presence", t)}
      welcomeLede={localizeIx3Default("Your blessing completes this ceremony.", t)}
      hideDefaultMeta
      heroMode="stacked"
      customHero={
        <div style={{ display: "grid", gap: "0.65rem", color: "#fafaf9" }}>
          <p className={styles.eyebrow} style={{ color: "rgba(250,250,249,0.82)" }}>
            {localizeIx3Default("In the tradition of our families", t)}
          </p>
          <h1 className="sr-only">{headline}</h1>
          <Experience3NameStack name1={name1} name2={name2} tone="dark" />
        </div>
      }
    >
      <Experience3SectionReveal>
        <Experience3BlessingSeal
          tone="light"
          mark={monogram || "AK"}
          lede={localizeIx3Default("Two houses · one blessing", t)}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3CoupleCard tone="light" name1={name1} name2={name2 || null} />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <Experience3OrnamentRule tone="light" mark="◈" />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={1}>
        <section aria-label={localizeIx3Default("Heritage note", t)}>
          <p className={styles.note}>
            {props.invitation.message ||
              localizeIx3Default("With reverence for custom and the warmth of family, we invite you to witness the joining of two houses—libation, blessing, and celebration shared together.", t)}
          </p>
        </section>
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3CeremonyChapters
          tone="light"
          chapters={[
            {
              title: localizeIx3Default("Libation", t),
              detail: localizeIx3Default("Elders open the day with gratitude for the families gathered.", t),
            },
            {
              title: localizeIx3Default("Blessing", t),
              detail: localizeIx3Default("The couple receives the prayers that bind two houses as one.", t),
            },
            {
              title: localizeIx3Default("Celebration", t),
              detail: localizeIx3Default("Music, cloth, and shared joy close the ceremonial circle.", t),
            },
          ]}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3DateLockup
          tone="light"
          label="Ceremony day"
          weekday={date.weekday}
          day={date.day}
          month={date.month}
          year={date.year}
          time={date.time}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={2}>
        <Experience3VenuePanel
          tone="light"
          heading={localizeIx3Default("Reception", t)}
          venue={props.event.venueName}
          landmark={props.event.landmark}
          dressCode={props.event.dressCode}
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3EssentialsTimeline beats={beats} heading="Ceremony programme" tone="light" />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3EventCountdown
          startAtIso={props.event.startDateRaw}
          label="Until the ceremony"
          tone="light"
        />
      </Experience3SectionReveal>
      <Experience3SectionReveal delay={3}>
        <Experience3JourneyNote
          tone="light"
          title="Guest journey"
          body="Open the seal, honour the couple, review ceremony details, offer your ceremonial reply, and keep your admission QR for the gathering."
        />
      </Experience3SectionReveal>
    </Experience3Shell>
  );
}
