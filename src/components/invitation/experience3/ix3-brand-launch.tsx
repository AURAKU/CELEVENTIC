"use client";

import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EventCountdown } from "@/components/invitation/experience3/modules/event-countdown";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { IX3_BRAND_LAUNCH } from "@/lib/invitation/studio3/reference-definitions";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

export function Ix3BrandLaunchTemplate(props: InvitationRendererProps) {
  const { t } = useLocale();
  const brand = props.event.hostName || props.event.title;
  const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);

  const beats = [
    {
      label: localizeIx3Default("Reveal", t),
      detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
    },
    props.event.venueName || props.event.landmark
      ? {
          label: localizeIx3Default("Showroom", t),
          detail: [props.event.venueName, props.event.landmark].filter(Boolean).join(" · "),
        }
      : null,
    props.event.dressCode ? { label: localizeIx3Default("Dress", t), detail: props.event.dressCode } : null,
  ].filter(Boolean) as Array<{ label: string; detail: string }>;

  return (
    <Experience3Shell
      {...props}
      definition={IX3_BRAND_LAUNCH}
      tone="dark"
      composition="launch"
      headline={props.event.title}
      kicker={localizeIx3Default("Private launch experience", t)}
      monogram={brand.slice(0, 1).toUpperCase()}
      welcomeEyebrow={localizeIx3Default("VIP access", t)}
      welcomeLede={localizeIx3Default("Your place is confirmed for the reveal.", t)}
    >
      <div className={styles.divider} aria-hidden />
        <section aria-label={localizeIx3Default("Launch briefing", t)}>
        <p className={styles.note} style={{ letterSpacing: "0.04em", fontSize: "0.92rem" }}>
          {t("invite.ix3_dna_launch_note", { brand })}
        </p>
      </section>
      <Experience3EventCountdown
        startAtIso={props.event.startDateRaw}
        label="Launch countdown"
        tone="dark"
      />
      <Experience3EssentialsTimeline beats={beats} heading={localizeIx3Default("Programme", t)} tone="dark" />
    </Experience3Shell>
  );
}
