/**
 * Mirrors the studio constants in src/lib/ticketing-studio/model.ts.
 * Kept local so this phase does not import the catalog registry.
 */
export const TICKET_DESIGN_KIND = "ticket-design-v1" as const;
export const TICKET_PRODUCT_TYPE = "TICKET_DESIGN" as const;
export const TICKET_QR_PREVIEW_SENTINEL = "celeventic-ticket-design-preview" as const;
export const PUBLISHED_TICKET_FACE_KIND = "published-ticket-face" as const;
export const PUBLISHING_PAYMENTS = "not-in-this-phase" as const;
export const PUBLISHED_VERSION = 1 as const;

/** Same byte cap as DOCUMENT_BYTE_LIMIT in the studio model. */
export const SNAPSHOT_BYTE_LIMIT = 500_000;
export const BLOCK_LIMIT = 80;

export const TICKET_FORMATS = {
  portrait: { width: 720, height: 1280 },
  landscape: { width: 1280, height: 720 },
  compact: { width: 800, height: 400 },
} as const;

export type TicketFormat = keyof typeof TICKET_FORMATS;

/**
 * Exact keys readTicketDesignDocument rejects, plus any inventory* key.
 * Ticket.inventoryState is inventory data and must not ride on a face.
 */
export const FORBIDDEN_KEYS = new Set([
  "price",
  "ticketOrderId",
  "admissionToken",
  "ledgerId",
  "paymentId",
  "ownerId",
]);

export const LOCKED_VARIABLES = [
  "{{event_title}}",
  "{{ticket_holder}}",
  "{{venue}}",
  "{{event_date}}",
  "{{entry_gate}}",
  "{{section}}",
  "{{row}}",
  "{{seat}}",
  "{{ticket_class}}",
  "{{qr_credential}}",
] as const;

export type LockedVariable = (typeof LOCKED_VARIABLES)[number];

export const ALLOWED_BLOCK_TYPES = new Set([
  "text",
  "qr",
  "image",
  "logo",
  "frame",
  "divider",
  "rsvp_button",
  "pattern_overlay",
]);

export const BINDING_KEYS = new Set(["eventId", "eventTitle", "venue", "eventDate", "publishedAt"]);
export const HOLDER_KEYS = new Set([
  "ticketHolder",
  "entryGate",
  "section",
  "row",
  "seat",
  "ticketClass",
  "text",
  "qrCredential",
]);

/** Canonical holder-text keys that would rewrite a locked variable. */
export const LOCKED_TEXT_KEYS = new Set([
  "eventtitle",
  "title",
  "ticketholder",
  "holder",
  "venue",
  "eventdate",
  "date",
  "entrygate",
  "gate",
  "section",
  "row",
  "seat",
  "ticketclass",
  "class",
  "qrcredential",
  "qr",
]);
