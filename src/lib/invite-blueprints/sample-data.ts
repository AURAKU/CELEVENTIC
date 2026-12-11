import type { InvitationEventData } from "@/types/invitation-design";
import { CATALOG_DEMO_IDENTITIES } from "@/lib/invitation-mvp/catalog-public-copy";
import type { InviteCategory } from "./blueprint-types";

/** Gallery preview mode renders the real viewer over sample data. */

function isoDaysFromNow(days: number, hour = 14): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

export function getSampleEvent(category: InviteCategory): InvitationEventData {
  if (category === "funeral") {
    const raw = isoDaysFromNow(21, 9);
    return {
      title: "Celebration of Life. Madam Akosua Asantewaa Addo",
      hostName: "The Addo Family",
      description:
        "1948 to 2026. A devoted mother, grandmother, and pillar of her community. Her warmth, wisdom, and unwavering faith touched every life she met. We gather to honour a life beautifully lived.",
      startDate: new Date(raw).toDateString(),
      startDateRaw: raw,
      venueName: "St. Peter's Methodist Church, Kumasi",
      landmark: "Near Adum Central, opposite Prempeh Assembly Hall",
      mapsLink: null,
      contactPhone: null,
      dressCode: "Black and red traditional cloth",
      coverImageUrl: null,
    };
  }
  const raw = isoDaysFromNow(90, 14);
  return {
    title: "The Wedding of Ama & Kofi",
    hostName: "Ama Owusu & Kofi Mensah",
    description:
      "Two families become one. Join us as we celebrate the union of Ama and Kofi with joy, music, and dancing.",
    startDate: new Date(raw).toDateString(),
    startDateRaw: raw,
    venueName: "Labadi Beach Hotel, Accra",
    landmark: "Off La Road, adjacent to La Palm Royal Beach",
    mapsLink: null,
    contactPhone: null,
    dressCode: "Formal · Colour of the day: Emerald & Gold",
    coverImageUrl: null,
  };
}

export function getSampleInvitation(slug: string) {
  const identity = CATALOG_DEMO_IDENTITIES[slug];
  return {
    // "preview-" prefix keeps RSVP + analytics no-ops (isPreviewInvitationId).
    id: `preview-${slug}`,
    name: identity?.invitationName ?? "Template preview",
    message: identity?.message ?? null,
    uniqueLink: `preview-${slug}`,
  };
}

/** Paged catalogue previews use that template's fictional sample, not one shared couple. */
export function getCatalogPreviewEvent(slug: string, category: InviteCategory): InvitationEventData {
  const base = getSampleEvent(category);
  const identity = CATALOG_DEMO_IDENTITIES[slug];
  if (!identity) return base;
  return {
    ...base,
    title: identity.title,
    hostName: identity.hostName,
    description: identity.message,
    venueName: identity.venueName,
    landmark: identity.landmark,
    dressCode: identity.dressCode ?? base.dressCode,
  };
}
