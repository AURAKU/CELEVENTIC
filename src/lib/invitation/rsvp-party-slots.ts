/**
 * RSVP party-slot copy for invitations that admit a plus-one or more.
 * Pure helpers shared by theme RSVP and the generic RSVP panel.
 */

export function clampAttendingCount(attending: number, allowance: number): number {
  const max = Math.max(1, Math.trunc(allowance) || 1);
  const value = Number.isFinite(attending) ? Math.trunc(attending) : 1;
  return Math.max(1, Math.min(max, value));
}

export function rsvpPartyCapacityLine(allowance: number): string {
  const max = Math.max(1, Math.trunc(allowance) || 1);
  // Exact admitted headcount — no "you and N additional" phrasing.
  return max === 1 ? "1 guest only" : `${max} guests only`;
}

/**
 * Live guidance while the guest picks how many seats to confirm.
 * Remaining = unused invitation slots (not gate remaining after check-in).
 */
export function rsvpPartySlotGuidance(allowance: number, attending: number): {
  summary: string;
  detail: string;
  companions: number;
  remaining: number;
  confirmed: number;
} {
  const max = Math.max(1, Math.trunc(allowance) || 1);
  const confirmed = clampAttendingCount(attending, max);
  const companions = confirmed - 1;
  const remaining = max - confirmed;

  if (max === 1) {
    return {
      // NBSP keeps "Confirming" with its count so narrow columns wrap at spaces only.
      summary: "Confirming\u00A01 seat",
      detail: "This invitation is for you alone.",
      companions: 0,
      remaining: 0,
      confirmed: 1,
    };
  }

  const summary =
    companions === 0
      ? `Confirming\u00A01 of ${max} seats · just you`
      : companions === 1
        ? `Confirming\u00A0${confirmed} of ${max} seats · you + 1 companion`
        : `Confirming\u00A0${confirmed} of ${max} seats · you + ${companions} companions`;

  const detail =
    remaining === 0
      ? "You’re using every seat on this invitation. The hosts will plan for that full party."
      : remaining === 1
        ? "1 seat on this invitation will stay unused unless you raise the count."
        : `${remaining} seats on this invitation will stay unused unless you raise the count.`;

  return { summary, detail, companions, remaining, confirmed };
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

export function localizeRsvpPartyCopy(
  allowance: number,
  attending: number,
  t: Translate
): { capacity: string; summary: string; detail: string; confirmed: number } {
  const guidance = rsvpPartySlotGuidance(allowance, attending);
  const max = Math.max(1, Math.trunc(allowance) || 1);
  const capacity = max === 1 ? t("rsvp.capacity_one") : t("rsvp.capacity_many", { max });
  let summary: string;
  if (max === 1) {
    summary = t("rsvp.confirming_one");
  } else if (guidance.companions === 0) {
    summary = t("rsvp.confirming_just_you", { max });
  } else if (guidance.companions === 1) {
    summary = t("rsvp.confirming_one_companion", { confirmed: guidance.confirmed, max });
  } else {
    summary = t("rsvp.confirming_companions", {
      confirmed: guidance.confirmed,
      max,
      companions: guidance.companions,
    });
  }
  const detail =
    max === 1
      ? t("rsvp.alone")
      : guidance.remaining === 0
        ? t("rsvp.every_seat")
        : guidance.remaining === 1
          ? t("rsvp.unused_one")
          : t("rsvp.unused_many", { remaining: guidance.remaining });
  return { capacity, summary, detail, confirmed: guidance.confirmed };
}

export function rsvpAcceptedThankYou(attending: number, allowance: number): string {
  const max = Math.max(1, Math.trunc(allowance) || 1);
  const confirmed = clampAttendingCount(attending, max);
  if (max === 1 || confirmed === 1) {
    return "Your reply has been received with gratitude. The hosts have been notified for seating and planning.";
  }
  return `You’ve confirmed ${confirmed} of ${max} seats. The hosts now have your exact party size for seating and planning.`;
}

/** Guest-facing confirmation after Accept / Decline / Maybe — button labels stay the same. */
export function rsvpGuestFeedback(
  response: "ACCEPTED" | "DECLINED" | "MAYBE",
  attending = 1,
  allowance = 1
): { headline: string; whisper: string; body: string } {
  if (response === "ACCEPTED") {
    return {
      headline: "Accept",
      whisper: "With joy",
      body: rsvpAcceptedThankYou(attending, allowance),
    };
  }
  if (response === "DECLINED") {
    return {
      headline: "Decline",
      whisper: "With regret",
      body: "We've noted you cannot join. The hosts have been told with care for seating and planning.",
    };
  }
  return {
    headline: "Maybe",
    whisper: "Still hoping",
    body: "We've noted you may still join. The hosts will keep your place in hope for seating and planning.",
  };
}

export function localizeRsvpGuestFeedback(
  response: "ACCEPTED" | "DECLINED" | "MAYBE",
  attending: number,
  allowance: number,
  t: Translate
): { headline: string; whisper: string; body: string } {
  const max = Math.max(1, Math.trunc(allowance) || 1);
  const confirmed = clampAttendingCount(attending, max);
  if (response === "ACCEPTED") {
    return {
      headline: t("rsvp.accept"),
      whisper: t("rsvp.whisper_accept"),
      body:
        max === 1 || confirmed === 1
          ? t("rsvp.thanks_solo")
          : t("rsvp.thanks_party", { confirmed, max }),
    };
  }
  if (response === "DECLINED") {
    return {
      headline: t("rsvp.decline"),
      whisper: t("rsvp.whisper_decline"),
      body: t("rsvp.thanks_decline"),
    };
  }
  return {
    headline: t("rsvp.maybe"),
    whisper: t("rsvp.whisper_maybe"),
    body: t("rsvp.thanks_maybe"),
  };
}

/** Solid cream confirmation card — never a ~9% accent wash with matching text. */
export const RSVP_FEEDBACK_CREAM = "#FFFDF8";
export const RSVP_FEEDBACK_INK = "#1C1917";
const RSVP_FEEDBACK_BODY = "#292524";
const RSVP_FEEDBACK_WHISPER = "#3F3A36";
const RSVP_FEEDBACK_FALLBACK_ACCENT = "#0D9488";

export type RsvpGuestFeedbackSurface = {
  backgroundColor: string;
  color: string;
  borderColor: string;
  thanksColor: string;
  choiceColor: string;
  whisperColor: string;
  bodyColor: string;
};

function normalizeHexColor(input?: string | null): string | null {
  if (!input) return null;
  const raw = input.trim();
  const hex = raw.startsWith("#") ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex
      .split("")
      .map((c) => `${c}${c}`)
      .join("")}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex)) return `#${hex}`.toUpperCase();
  const rgb = raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!rgb) return null;
  return `#${[rgb[1], rgb[2], rgb[3]]
    .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

function hexChannel(hex: string, index: number): number {
  return parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
}

function relativeLuminance(hex: string): number {
  const channels = [0, 1, 2].map((index) => {
    const value = hexChannel(hex, index) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** WCAG contrast ratio for two hex/rgb colours. Null when either token cannot be parsed. */
export function rsvpContrastRatio(a: string, b: string): number | null {
  const left = normalizeHexColor(a);
  const right = normalizeHexColor(b);
  if (!left || !right) return null;
  const la = relativeLuminance(left);
  const lb = relativeLuminance(right);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixHexToward(hex: string, target: [number, number, number], amount: number): string {
  const mixed = [0, 1, 2].map((index) => {
    const start = hexChannel(hex, index);
    return Math.round(start + (target[index] - start) * amount);
  });
  return `#${mixed.map((n) => n.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function ensureReadableOn(color: string, background: string, required: number): string {
  const start = normalizeHexColor(color) ?? RSVP_FEEDBACK_INK;
  const bg = normalizeHexColor(background) ?? RSVP_FEEDBACK_CREAM;
  const current = rsvpContrastRatio(start, bg);
  if (current !== null && current >= required) return start;
  const target: [number, number, number] = relativeLuminance(bg) > 0.5 ? [0, 0, 0] : [255, 255, 255];
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixHexToward(start, target, step / 20);
    const ratio = rsvpContrastRatio(candidate, bg);
    if (ratio !== null && ratio >= required) return candidate;
  }
  return relativeLuminance(bg) > 0.5 ? "#000000" : "#FFFFFF";
}

/**
 * Authoritative confirmation colours for invitation RSVP themes.
 * Solid ivory panel + dark ink; accent is kept for the border and choice label
 * after it is darkened enough to read on cream. Light theme inks are honoured
 * when they already clear contrast; pale/dark-theme inks fall back to near-black.
 */
export function rsvpGuestFeedbackSurface(options?: {
  accentColor?: string;
  variant?: "light" | "dark" | "fashion";
  textColor?: string;
}): RsvpGuestFeedbackSurface {
  const cream = RSVP_FEEDBACK_CREAM;
  const accent = normalizeHexColor(options?.accentColor) ?? RSVP_FEEDBACK_FALLBACK_ACCENT;
  const requestedInk = normalizeHexColor(options?.textColor);
  const ink =
    requestedInk && (rsvpContrastRatio(requestedInk, cream) ?? 0) >= 7
      ? requestedInk
      : RSVP_FEEDBACK_INK;
  const body = ensureReadableOn(RSVP_FEEDBACK_BODY, cream, 7);
  return {
    backgroundColor: cream,
    color: ink,
    borderColor: ensureReadableOn(accent, cream, 3),
    thanksColor: ink,
    choiceColor: ensureReadableOn(accent, cream, 7),
    whisperColor: ensureReadableOn(RSVP_FEEDBACK_WHISPER, cream, 7),
    bodyColor: body,
  };
}
