import type { EditorSnapshot } from "@/lib/ticketing-studio/model";
import type {
  LockedVariable,
  PUBLISHED_TICKET_FACE_KIND,
  PUBLISHED_VERSION,
  PUBLISHING_PAYMENTS,
  TICKET_DESIGN_KIND,
  TICKET_PRODUCT_TYPE,
  TicketFormat,
} from "./constants";

export type { EditorSnapshot };

export interface EventBinding {
  eventId: string;
  eventTitle: string;
  venue: string;
  eventDate: string;
  /** ISO-8601 timestamp stored on the revision. Defaults to the current time. */
  publishedAt?: string;
}

export interface HolderRecord {
  ticketHolder: string;
  entryGate: string;
  section: string;
  row: string;
  seat: string;
  ticketClass: string;
  /**
   * Untrusted copy from an organizer or holder.
   * Locked variables in this bag are rejected.
   * Artwork and sponsor keys are ignored.
   */
  text?: Record<string, string>;
  /**
   * Absent: the preview sentinel is used.
   * Any other value is rejected in this phase.
   */
  qrCredential?: string;
}

export interface PublishedAsset {
  readonly blockId: string;
  readonly content: string | null;
}

export interface FrozenEventBinding {
  readonly eventId: string;
  readonly eventTitle: string;
  readonly venue: string;
  readonly eventDate: string;
}

export interface PublishedTicketFace {
  readonly kind: typeof PUBLISHED_TICKET_FACE_KIND;
  readonly designKind: typeof TICKET_DESIGN_KIND;
  readonly productType: typeof TICKET_PRODUCT_TYPE;
  readonly version: typeof PUBLISHED_VERSION;
  readonly payments: typeof PUBLISHING_PAYMENTS;
  readonly publishedAt: string;
  readonly templateKind: string;
  readonly format: TicketFormat;
  readonly snapshot: EditorSnapshot;
  readonly eventBinding: FrozenEventBinding;
  readonly artwork: readonly PublishedAsset[];
  readonly sponsor: readonly PublishedAsset[];
}

export type TicketVariableMap = Readonly<Record<LockedVariable, string>>;
