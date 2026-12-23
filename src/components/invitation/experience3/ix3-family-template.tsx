"use client";

import type { Experience3Definition } from "@/lib/invitation/studio3/experience-definition";
import type { InvitationRendererProps } from "@/components/invitation/invitation-renderer-types";
import { Experience3Shell } from "@/components/invitation/experience3/experience3-shell";
import { Experience3EssentialsTimeline } from "@/components/invitation/experience3/modules/essentials-timeline";
import { Experience3EventCountdown } from "@/components/invitation/experience3/modules/event-countdown";
import styles from "./experience3-shell.module.css";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";

type Composition =
  | "editorial"
  | "launch"
  | "memorial"
  | "heritage"
  | "celebration"
  | "gala"
  | "concert"
  | "academic"
  | "shower";

type FamilyTemplateConfig = {
  definition: Experience3Definition;
  tone: "light" | "dark" | "solemn";
  composition: Composition;
  kicker: string;
  welcomeEyebrow: string;
  welcomeLede: string;
  note: string;
  scheduleHeading: string;
  showCountdown?: boolean;
  countdownLabel?: string;
  headlineFrom?: "title" | "host" | "deceased";
};

function resolveHeadline(
  props: InvitationRendererProps,
  from: FamilyTemplateConfig["headlineFrom"]
): string {
  if (from === "host") return props.event.hostName || props.event.title;
  if (from === "deceased") {
    return props.event.deceasedName?.trim() || props.event.hostName?.trim() || props.event.title;
  }
  return props.event.title;
}

export function createIx3FamilyTemplate(config: FamilyTemplateConfig) {
  function Ix3FamilyTemplate(props: InvitationRendererProps) {
    const { t } = useLocale();
    const headline = resolveHeadline(props, config.headlineFrom ?? "title");
    const date = useInvitationDateParts(props.event.startDateRaw ?? props.event.startDate);

    const beats = [
      {
        label: localizeIx3Default("When", t),
        detail: `${date.weekday}, ${date.day} ${date.month} ${date.year}${date.time ? ` · ${date.time}` : ""}`,
      },
      props.event.venueName || props.event.landmark
        ? {
            label: localizeIx3Default("Where", t),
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
        definition={config.definition}
        tone={config.tone}
        composition={config.composition}
        headline={headline}
        kicker={config.kicker}
        welcomeEyebrow={config.welcomeEyebrow}
        welcomeLede={config.welcomeLede}
      >
        <div className={styles.divider} aria-hidden />
        <section aria-label={localizeIx3Default("Invitation note", t)}>
          <p className={styles.note}>{localizeIx3Default(config.note, t)}</p>
        </section>
        {config.showCountdown ? (
          <Experience3EventCountdown
            startAtIso={props.event.startDateRaw}
            label={config.countdownLabel ?? localizeIx3Default("Countdown", t)}
            tone={config.tone === "solemn" ? "solemn" : config.tone}
          />
        ) : null}
        <Experience3EssentialsTimeline
          beats={beats}
          heading={config.scheduleHeading}
          tone={config.tone}
        />
      </Experience3Shell>
    );
  }

  Ix3FamilyTemplate.displayName = `Ix3Family(${config.definition.layout})`;
  return Ix3FamilyTemplate;
}
