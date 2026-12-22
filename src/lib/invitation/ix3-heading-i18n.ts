type Translate = (key: string, params?: Record<string, string | number>) => string;

const HEADING_KEYS: Record<string, string> = {
  Programme: "invite.ix3_programme",
  "Afternoon flow": "invite.ix3_afternoon_flow",
  "Night rhythm": "invite.ix3_night_rhythm",
  "On the bill": "invite.ix3_on_the_bill",
  "Set timing": "invite.ix3_set_timing",
  "Evening programme": "invite.ix3_evening_programme",
  "Wedding schedule": "invite.ix3_wedding_schedule",
  "Ceremony order": "invite.ix3_ceremony_order",
  "Ceremony programme": "invite.ix3_ceremony_programme",
  "Memorial timeline": "invite.ix3_memorial_timeline",
  "Line-up": "invite.ix3_lineup",
  "Tonight's toasts": "invite.ix3_toasts",
  "Where we gather": "invite.ix3_where_gather",
  "Where we meet": "invite.ix3_where_meet",
  Venue: "invite.ix3_venue",
  Arrival: "invite.ix3_arrival",
  Hall: "invite.ix3_hall",
  Reception: "invite.ix3_reception",
};

export function localizeIx3Heading(heading: string | undefined, fallbackKey: string, t: Translate): string {
  if (!heading?.trim()) return t(fallbackKey);
  const key = HEADING_KEYS[heading];
  return key ? t(key) : heading;
}

const LABEL_KEYS: Record<string, string> = {
  "The day": "invite.ix3_the_day",
  "Begins in": "invite.ix3_begins_in",
  "Until we gather": "invite.ix3_until_gather",
  "We gather": "invite.ix3_we_gather",
  "Doors open": "invite.ix3_doors_open",
  "Doors open in": "invite.ix3_doors_open_in",
  "Party night": "invite.ix3_party_night",
  "Party starts in": "invite.ix3_party_starts_in",
  "Launch countdown": "invite.ix3_launch_countdown",
  Showtime: "invite.ix3_showtime",
  Evening: "invite.ix3_evening",
  Ceremony: "invite.ix3_ceremony",
  "Until commencement": "invite.ix3_until_commencement",
  "Ceremony day": "invite.ix3_ceremony_day",
  "Until the ceremony": "invite.ix3_until_ceremony",
};

const JOURNEY_TITLES: Record<string, string> = {
  "Guest journey": "invite.ix3_guest_journey",
  "Your gentle path": "invite.ix3_gentle_path",
  "Night-of path": "invite.ix3_night_path",
};

const JOURNEY_BODIES: Record<string, string> = {
  "Review your place card, follow the programme, submit formal guest confirmation, and present your admission QR at arrival.":
    "invite.ix3_journey_gala",
  "Open with care, linger on the story, note the gathering details, send a warm reply, and keep your admission QR if the hosts request it.":
    "invite.ix3_journey_shower",
  "Step into the celebration, skim the toast list, RSVP with your party size, and keep your admission QR for the door.":
    "invite.ix3_journey_birthday",
  "Scan the stub, check doors and stage cues, claim your admission reply, then present your QR at entry.":
    "invite.ix3_journey_concert",
  "Read the citation, follow ceremony order, send your recognition reply, and keep your admission QR for the hall.":
    "invite.ix3_journey_graduation",
  "Open the seal, honour the couple, review ceremony details, offer your ceremonial reply, and keep your admission QR for the gathering.":
    "invite.ix3_journey_heritage",
};

export function localizeIx3Label(label: string | undefined, fallbackKey: string, t: Translate): string {
  if (!label?.trim()) return t(fallbackKey);
  const key = LABEL_KEYS[label];
  return key ? t(key) : label;
}

export function localizeIx3JourneyCopy(title: string, body: string, t: Translate): { title: string; body: string } {
  return {
    title: JOURNEY_TITLES[title] ? t(JOURNEY_TITLES[title]) : title,
    body: JOURNEY_BODIES[body] ? t(JOURNEY_BODIES[body]) : body,
  };
}

export function ix3HeadingI18nKeys(): string[] {
  return [...new Set([...Object.values(HEADING_KEYS), ...Object.values(LABEL_KEYS), ...Object.values(JOURNEY_TITLES), ...Object.values(JOURNEY_BODIES)])];
}
