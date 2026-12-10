import {
  PUBLISHED_TICKET_FACE_KIND,
  PUBLISHED_VERSION,
  PUBLISHING_PAYMENTS,
  TICKET_DESIGN_KIND,
  TICKET_PRODUCT_TYPE,
  TICKET_QR_PREVIEW_SENTINEL,
} from "./constants";
import { deepFreeze } from "./freeze";
import { TicketPublishingError } from "./errors";
import type { HolderRecord, PublishedTicketFace, TicketVariableMap } from "./types";
import { assertHolder, assertNoForbidden, assertPreviewQr } from "./validate";

/**
 * Fill locked variables from the published event binding and the holder record.
 * Holder text cannot replace those fields. The QR value is the preview sentinel.
 * Artwork and sponsor stay on the published design and are not returned here.
 */
export function personalize(published: PublishedTicketFace, holder: HolderRecord): TicketVariableMap {
  if (!published || typeof published !== "object") {
    throw new TicketPublishingError("Published ticket face is required");
  }
  if (published.kind !== PUBLISHED_TICKET_FACE_KIND) {
    throw new TicketPublishingError("Published ticket face is required");
  }
  if (published.version !== PUBLISHED_VERSION || published.payments !== PUBLISHING_PAYMENTS) {
    throw new TicketPublishingError("Published ticket face is not from this phase");
  }
  if (published.designKind !== TICKET_DESIGN_KIND || published.productType !== TICKET_PRODUCT_TYPE) {
    throw new TicketPublishingError("Published ticket face is not a ticket design");
  }
  assertNoForbidden(published);
  assertPreviewQr(published.snapshot.schema.blocks);
  const record = assertHolder(holder);
  const map: TicketVariableMap = {
    "{{event_title}}": published.eventBinding.eventTitle,
    "{{ticket_holder}}": record.ticketHolder,
    "{{venue}}": published.eventBinding.venue,
    "{{event_date}}": published.eventBinding.eventDate,
    "{{entry_gate}}": record.entryGate,
    "{{section}}": record.section,
    "{{row}}": record.row,
    "{{seat}}": record.seat,
    "{{ticket_class}}": record.ticketClass,
    "{{qr_credential}}": record.qrCredential ?? TICKET_QR_PREVIEW_SENTINEL,
  };
  return deepFreeze(map);
}
