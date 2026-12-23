"use client";

import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { Experience3EventCountdown } from "@/components/invitation/experience3/modules/event-countdown";
import { IX3_EDITORIAL_WEDDING } from "@/lib/invitation/studio3/reference-definitions";
import { parseCoupleNames } from "@/lib/invitation-templates";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3EditorialWeddingTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const { name1, name2 } = parseCoupleNames(props.event.title, props.event.hostName);
  const headline = name2 ? `${name1} & ${name2}` : props.event.title;
  const monogram = name2
    ? `${(name1[0] ?? "").toUpperCase()}${(name2[0] ?? "").toUpperCase()}`
    : (name1[0] ?? "C").toUpperCase();
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);

  const beats = [
    {
      label: localizeIx3Default("Ceremony", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    props.event.venueName || props.event.landmark
      ? {
          label: localizeIx3Default("Reception venue", t),
          detail: [props.event.venueName, props.event.landmark].filter(Boolean).join(" · "),
        }
      : null,
    props.event.dressCode
      ? { label: localizeIx3Default("Dress code", t), detail: props.event.dressCode }
      : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  return (
    <Experience3Shell
      {...props}
      definition={IX3_EDITORIAL_WEDDING}
      tone="light"
      composition="editorial"
      headline={headline}
      monogram={monogram}
      kicker={localizeIx3Default("Together with their families", t)}
      welcomeEyebrow={localizeIx3Default("Reserved for", t)}
      welcomeLede={localizeIx3Default("We would be honored by your presence.", t)}
    >
      <div className={styles.divider} aria-hidden />
      <section aria-label={localizeIx3Default("Wedding note", t)}>
        <p className={styles.note}>
          {localizeIx3Default("An editorial evening of vows, gathering, and quiet joy—composed with care for the guests who make the day complete.", t)}
        </p>
      </section>
      <Experience3EventCountdown
        startAtIso={props.event.startDateRaw}
        label="Until we gather"
        tone="light"
      />
      <Experience3EssentialsTimeline beats={beats} heading="Wedding schedule" tone="light" />
    </Experience3Shell>
  );
}
