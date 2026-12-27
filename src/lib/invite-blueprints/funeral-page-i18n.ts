import type { FuneralProgrammeStep } from "@/lib/invite-blueprints/funeral-invitation-copy";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const TITLE_KEYS: Record<string, string> = {
  "Laying in state": "invite.funeral_laying",
  Interment: "invite.funeral_interment",
  "Final funeral rites": "invite.funeral_final_rites",
  "Thanksgiving service": "invite.funeral_thanksgiving",
};

const PHRASE_KEYS: Record<string, string> = {
  "Date to be announced": "invite.funeral_date_tba",
  "Sunday following the funeral rites": "invite.funeral_sunday_following",
  "Service venue": "invite.funeral_service_venue",
  "Burial ground as announced by the family": "invite.funeral_burial_tba",
  "Date as announced": "invite.funeral_date_announced",
  "Venue as announced": "invite.funeral_venue_announced",
};

const DEFAULT_TIME_RANGE = /^(.+?)\s+to\s+(.+)$/i;

function localizePhrase(value: string, t: Translate): string {
  const key = PHRASE_KEYS[value];
  return key ? t(key) : value;
}

function localizeTime(value: string | undefined, t: Translate): string | undefined {
  if (!value) return value;
  const match = value.match(DEFAULT_TIME_RANGE);
  if (!match) return value;
  return t("invite.funeral_time_range", { start: match[1]!, end: match[2]! });
}

function programmeDetailLine(date: string, place: string, time: string | undefined, t: Translate): string {
  if (time && place) return t("invite.funeral_detail_at_from", { date, place, time });
  if (time) return t("invite.funeral_detail_from", { date, time });
  if (place) return t("invite.funeral_detail_at", { date, place });
  return date;
}

export function localizeFuneralProgramme(
  steps: FuneralProgrammeStep[],
  t: Translate
): FuneralProgrammeStep[] {
  return steps.map((step) => {
    const titleKey = TITLE_KEYS[step.title];
    const title = titleKey ? t(titleKey) : step.title;
    const date = localizePhrase(step.date, t);
    const place = localizePhrase(step.place, t);
    const time = localizeTime(step.time, t);
    return {
      ...step,
      title,
      date,
      place,
      time,
      detail: programmeDetailLine(date, place, time, t),
    };
  });
}

export function localizeFuneralCoverDefaults(
  copy: { eyebrow: string; headline: string; subtitle: string },
  t: Translate
): { eyebrow: string; headline: string; subtitle: string } {
  return {
    ...copy,
    eyebrow: copy.eyebrow === "In Loving Memory" ? t("invite.funeral_loving_memory") : copy.eyebrow,
    subtitle:
      copy.subtitle === "Celebration of Life" ? t("invite.funeral_celebration_of_life") : copy.subtitle,
  };
}

export function localizePagedIntro(introText: string, t: Translate): string {
  const normalized = introText.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalized === "together with their families" ? t("invite.paged_together_families") : introText;
}

export function funeralPageI18nKeys(): string[] {
  return [
    "invite.paged_dear_invited",
    "invite.paged_together_families",
    "invite.paged_date_time",
    "invite.paged_when",
    "invite.paged_where",
    "invite.paged_service_venue",
    "invite.paged_dress",
    "invite.paged_date",
    "invite.paged_time",
    "invite.paged_venue",
    "invite.paged_dress_code",
    "invite.paged_hosted_by",
    "invite.paged_view_arrangements",
    "invite.paged_confirm_attendance",
    "invite.paged_aged",
    "invite.paged_aged_aria",
    "invite.paged_memorial_portrait_of",
    "invite.paged_the_deceased",
    "invite.funeral_arrangements",
    "invite.funeral_programme_title",
    "invite.funeral_in_honour",
    "invite.funeral_key_facts_aria",
    "invite.funeral_directions_aria",
    "invite.funeral_order_of_service",
    "invite.funeral_programme_aria",
    "invite.funeral_family_contact",
    "invite.funeral_view_venue_map",
    "invite.paged_the_details",
    "invite.paged_when_where",
    "invite.funeral_loving_memory",
    "invite.funeral_celebration_of_life",
    "invite.funeral_date_tba",
    "invite.funeral_sunday_following",
    "invite.funeral_burial_tba",
    "invite.funeral_date_announced",
    "invite.funeral_venue_announced",
    "invite.funeral_laying",
    "invite.funeral_interment",
    "invite.funeral_final_rites",
    "invite.funeral_thanksgiving",
    "invite.funeral_at",
    "invite.funeral_from",
    "invite.funeral_time_range",
    "invite.funeral_detail_at_from",
    "invite.funeral_detail_from",
    "invite.funeral_detail_at",
    "invite.funeral_map_of",
    "invite.funeral_map_preview",
    "invite.funeral_open_maps_aria",
    "invite.funeral_open_in_maps",
    "invite.close_gratitude",
    "invite.close_thank_present",
    "invite.close_funeral_thanks",
    "invite.close_celebrate",
    "invite.close_thank_you",
    "invite.wishes_condolences",
    "invite.wishes_lasting_word",
    "invite.wishes_comfort_family",
    "invite.wishes_blessings",
    "invite.wishes_guest_title",
    "invite.wishes_share_couple",
    "invite.story_loving_memory",
    "invite.story_life_lived",
    "invite.story_remembering",
    "invite.story_portrait_of",
    "invite.story_forever_hearts",
    "invite.story_our_story",
    "invite.story_how_began",
    "invite.story_photo",
    "invite.venue_directions",
    "invite.venue_journey_lede",
    "invite.venue_landmark",
    "invite.venue_back_arrangements",
    "invite.venue_getting_there",
    "invite.rsvp_attendance",
    "invite.rsvp_join_family",
    "invite.rsvp_presence_comfort",
    "invite.rsvp_celebrate",
    "invite.rsvp_kicker",
    "invite.paged_save_service_date",
    "invite.paged_add_to_calendar",
    "invite.paged_saving_reminder",
    "invite.paged_reminder_saved",
    "invite.paged_try_again",
    "invite.paged_funeral_cal_title",
    "invite.paged_funeral_cal_desc",
    "invite.paged_cal_venue",
    "invite.paged_cal_landmark",
    "invite.paged_service_underway",
    "invite.paged_celebration_begun",
    "invite.paged_until_service",
    "invite.paged_until_celebration",
    "invite.paged_days",
    "invite.paged_hours",
    "invite.paged_min",
    "invite.paged_sec",
    "invite.paged_create_own",
    "invite.paged_open_event_guide",
    "invite.paged_powered_aria",
    "invite.paged_powered_by",
    "invite.directions",
  ];
}
