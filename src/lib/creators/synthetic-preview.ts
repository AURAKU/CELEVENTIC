import type { TemplateRenderContext } from "@/types/template-engine";

/**
 * Studio and catalogue previews bind only this synthetic data.
 * Customer event, guest, RSVP, payment, and credential values are bound later
 * by EventOS / ticketing — never stored on the creator template record.
 */
export const CREATOR_SYNTHETIC_PREVIEW: Required<
  Pick<
    TemplateRenderContext,
    | "event_title"
    | "host_name"
    | "event_date"
    | "event_time"
    | "venue"
    | "landmark"
    | "dress_code"
    | "guest_name"
    | "qr_code"
    | "rsvp_link"
    | "ticket_type"
  >
> = {
  event_title: "Sample Celebration",
  host_name: "The Host Family",
  event_date: "Saturday, 14 June 2026",
  event_time: "2:30 PM",
  venue: "Royal Palm Events Centre",
  landmark: "East Legon, Accra",
  dress_code: "Formal / Traditional",
  guest_name: "Honoured Guest",
  qr_code: "celeventic:preview:template",
  rsvp_link: "/preview/rsvp",
  ticket_type: "General admission",
};

export const CREATOR_PREVIEW_QR_TOKEN = "celeventic:preview:template";
