import { GUEST_ZERO_INTRO_BEATS } from "./guest-zero-experience";
import { guestHelpTopicI18nId } from "./guest-help-i18n";

type Translate = (key: string, params?: Record<string, string | number>) => string;

export type LocalizedGuestIntroBeat = {
  id: string;
  title: string;
  caption: string;
  narration: string;
  what: string;
  doNext: string;
  why: string;
  after: string;
  durationMs: number;
};

export function guestIntroI18nKeys(): string[] {
  const keys = [
    "guest_intro.region",
    "guest_intro.title",
    "guest_intro.body",
    "guest_intro.show_me",
    "guest_intro.close_tour",
    "guest_intro.why",
    "guest_intro.after",
  ];
  for (const beat of GUEST_ZERO_INTRO_BEATS) {
    const prefix = guestHelpTopicI18nId(beat.id);
    keys.push(
      `guest_intro.${prefix}_title`,
      `guest_intro.${prefix}_caption`,
      `guest_intro.${prefix}_narration`,
      `guest_intro.${prefix}_what`,
      `guest_intro.${prefix}_do`,
      `guest_intro.${prefix}_why`,
      `guest_intro.${prefix}_after`
    );
  }
  return keys;
}

export function localizeGuestIntroBeat(
  beat: (typeof GUEST_ZERO_INTRO_BEATS)[number],
  t: Translate
): LocalizedGuestIntroBeat {
  const prefix = guestHelpTopicI18nId(beat.id);
  return {
    id: beat.id,
    title: t(`guest_intro.${prefix}_title`),
    caption: t(`guest_intro.${prefix}_caption`),
    narration: t(`guest_intro.${prefix}_narration`),
    what: t(`guest_intro.${prefix}_what`),
    doNext: t(`guest_intro.${prefix}_do`),
    why: t(`guest_intro.${prefix}_why`),
    after: t(`guest_intro.${prefix}_after`),
    durationMs: beat.durationMs,
  };
}
