import type { SeatingVisibilityReason } from "@/lib/seating/seating-theme";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const HOLD_KEYS: Record<string, string> = {
  draft_unpublished: "invite.seat_hold_draft",
  awaiting_rsvp: "invite.seat_hold_rsvp",
  awaiting_admission: "invite.seat_hold_admission",
  awaiting_window: "invite.seat_hold_window",
  manual_hold: "invite.seat_hold_manual",
  portal_only: "invite.seat_hold_portal",
};

export function localizeSeatingHoldMessage(reason: SeatingVisibilityReason, t: Translate): string {
  return t(HOLD_KEYS[reason] ?? "invite.seat_hold_soon");
}

export function localizeSeatingStageEyebrow(planType: string | null | undefined, t: Translate): string {
  return planType === "CEREMONY" ? t("invite.seat_stage_ceremony") : t("invite.seat_stage_reception");
}

export function seatingI18nKeys(): string[] {
  return [
    "invite.seat_aria",
    "invite.seat_yours",
    "invite.seat_mine",
    "invite.seat_pending",
    "invite.seat_ceremony",
    "invite.seat_reserved_section",
    "invite.seat_chair_reserved",
    "invite.seat_places_n",
    "invite.seat_places",
    "invite.seat_hide_directions",
    "invite.seat_find_ceremony",
    "invite.seat_find_table",
    "invite.seat_find",
    "invite.seat_stage_ceremony",
    "invite.seat_stage_reception",
    ...Object.values(HOLD_KEYS),
    "invite.seat_hold_soon",
    "invite.seat_arrived",
    "invite.seat_remain_one",
    "invite.seat_remain_many",
    "invite.seat_ceremony_seat",
    "invite.seat_event_seating",
    "invite.seat_admitted",
    "invite.seat_awaiting",
    "invite.seat_look_ceremony",
    "invite.seat_look_table",
    "invite.seat_your_ceremony_section",
    "invite.seat_your_event_table",
    "invite.seat_in_zone",
  ];
}
