export const IX3_RSVP_FAMILIES = [
  "heritage",
  "gala",
  "shower",
  "academic",
  "celebration",
  "concert",
  "editorial",
  "launch",
  "memorial",
] as const;

export type Ix3RsvpFamily = (typeof IX3_RSVP_FAMILIES)[number];

export type Ix3RsvpFamilyCopy = {
  frameLabel: string;
  prompt: string;
  accept: string;
  decline: string;
  maybe: string;
  acceptMark: string;
  declineMark: string;
  maybeMark: string;
  acceptSuccess: string;
  declineSuccess: string;
  maybeSuccess: string;
};

const FIELDS: Array<keyof Ix3RsvpFamilyCopy> = [
  "frameLabel",
  "prompt",
  "accept",
  "decline",
  "maybe",
  "acceptMark",
  "declineMark",
  "maybeMark",
  "acceptSuccess",
  "declineSuccess",
  "maybeSuccess",
];

const FIELD_KEYS: Record<keyof Ix3RsvpFamilyCopy, string> = {
  frameLabel: "frame",
  prompt: "prompt",
  accept: "accept",
  decline: "decline",
  maybe: "maybe",
  acceptMark: "accept_mark",
  declineMark: "decline_mark",
  maybeMark: "maybe_mark",
  acceptSuccess: "accept_success",
  declineSuccess: "decline_success",
  maybeSuccess: "maybe_success",
};

type Translate = (key: string, params?: Record<string, string | number>) => string;

export function ix3RsvpI18nKey(family: Ix3RsvpFamily, field: keyof Ix3RsvpFamilyCopy): string {
  return `ix3_rsvp.${family}_${FIELD_KEYS[field]}`;
}

export function ix3RsvpI18nKeys(): string[] {
  return IX3_RSVP_FAMILIES.flatMap((family) =>
    FIELDS.map((field) => ix3RsvpI18nKey(family, field))
  );
}

export function localizeIx3RsvpFamilyCopy(
  family: Ix3RsvpFamily,
  t: Translate
): Ix3RsvpFamilyCopy {
  return {
    frameLabel: t(ix3RsvpI18nKey(family, "frameLabel")),
    prompt: t(ix3RsvpI18nKey(family, "prompt")),
    accept: t(ix3RsvpI18nKey(family, "accept")),
    decline: t(ix3RsvpI18nKey(family, "decline")),
    maybe: t(ix3RsvpI18nKey(family, "maybe")),
    acceptMark: t(ix3RsvpI18nKey(family, "acceptMark")),
    declineMark: t(ix3RsvpI18nKey(family, "declineMark")),
    maybeMark: t(ix3RsvpI18nKey(family, "maybeMark")),
    acceptSuccess: t(ix3RsvpI18nKey(family, "acceptSuccess")),
    declineSuccess: t(ix3RsvpI18nKey(family, "declineSuccess")),
    maybeSuccess: t(ix3RsvpI18nKey(family, "maybeSuccess")),
  };
}
