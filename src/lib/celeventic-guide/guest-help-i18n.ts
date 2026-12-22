import type { GuestContextualTopic } from "./guest-zero-experience";

type Translate = (key: string, params?: Record<string, string | number>) => string;

/** Catalog ids use underscores; topic ids keep the public hyphenated form. */
export function guestHelpTopicI18nId(id: string): string {
  if (id === "event-guide") return "event_guide";
  if (id === "event-day") return "event_day";
  return id;
}

export function guestHelpI18nKeysForTopic(topic: GuestContextualTopic): string[] {
  const prefix = guestHelpTopicI18nId(topic.id);
  const keys = [
    `guest_help.${prefix}_trigger`,
    `guest_help.${prefix}_title`,
    `guest_help.${prefix}_what`,
    `guest_help.${prefix}_do`,
    `guest_help.${prefix}_why`,
    `guest_help.${prefix}_after`,
  ];
  topic.steps.forEach((_, index) => {
    keys.push(
      `guest_help.${prefix}_step${index + 1}_title`,
      `guest_help.${prefix}_step${index + 1}_body`
    );
  });
  return keys;
}

export function localizeGuestHelpTopic(
  topic: GuestContextualTopic,
  t: Translate
): GuestContextualTopic {
  const prefix = guestHelpTopicI18nId(topic.id);
  return {
    ...topic,
    triggerLabel: t(`guest_help.${prefix}_trigger`),
    title: t(`guest_help.${prefix}_title`),
    what: t(`guest_help.${prefix}_what`),
    doNext: t(`guest_help.${prefix}_do`),
    why: t(`guest_help.${prefix}_why`),
    after: t(`guest_help.${prefix}_after`),
    steps: topic.steps.map((_, index) => ({
      title: t(`guest_help.${prefix}_step${index + 1}_title`),
      body: t(`guest_help.${prefix}_step${index + 1}_body`),
    })),
  };
}
