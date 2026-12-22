"use client";

import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { IX3_MEMORIAL } from "@/lib/invitation/studio3/reference-definitions";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3MemorialTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const remembered =
    props.event.deceasedName?.trim() ||
    props.event.hostName?.trim() ||
    props.event.title;
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);

  const beats = [
    {
      label: localizeIx3Default("Service", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    props.event.venueName || props.event.landmark
      ? {
          label: localizeIx3Default("Location", t),
          detail: [props.event.venueName, props.event.landmark].filter(Boolean).join(" · "),
        }
      : null,
    props.event.dressCode
      ? { label: localizeIx3Default("Attire", t), detail: props.event.dressCode }
      : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  return (
    <Experience3Shell
      {...props}
      definition={IX3_MEMORIAL}
      tone="solemn"
      composition="memorial"
      headline={remembered}
      kicker={localizeIx3Default("A service of remembrance", t)}
      welcomeEyebrow={localizeIx3Default("With gratitude", t)}
      welcomeLede={localizeIx3Default("Your presence brings comfort to the family.", t)}
    >
      <div className={styles.divider} aria-hidden />
      <section aria-label={localizeIx3Default("Memorial tribute", t)}>
        <p className={styles.note}>
          {localizeIx3Default("A calm gathering in honor of a life remembered. Motion remains gentle; sound stays optional and never intrusive.", t)}
        </p>
      </section>
      <Experience3EssentialsTimeline beats={beats} heading="Memorial timeline" tone="solemn" />
    </Experience3Shell>
  );
}
