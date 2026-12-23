import type { EditorSnapshot } from "@/lib/ticketing-studio/model";
import {
  PUBLISHED_TICKET_FACE_KIND,
  PUBLISHED_VERSION,
  PUBLISHING_PAYMENTS,
  TICKET_DESIGN_KIND,
  TICKET_PRODUCT_TYPE,
  type TicketFormat,
} from "./constants";
import { cloneData, deepFreeze } from "./freeze";
import type { EventBinding, PublishedAsset, PublishedTicketFace } from "./types";
import { assertEventBinding, assertSnapshot } from "./validate";

function assets(snapshot: EditorSnapshot, key: "artwork" | "sponsor"): PublishedAsset[] {
  return snapshot.schema.blocks
    .filter((block) => block.key === key)
    .map((block) => ({ blockId: block.id, content: block.content ?? null }));
}

/**
 * Freeze a studio snapshot plus an event binding into a published face.
 * Version is always 1. Payments, inventory, and admission stay out.
 */
export function publishDesign(snapshot: EditorSnapshot, eventBinding: EventBinding): PublishedTicketFace {
  assertSnapshot(snapshot);
  const binding = assertEventBinding(eventBinding);
  const frozenSnapshot = cloneData(snapshot);
  const publishedAt = binding.publishedAt ?? new Date().toISOString();
  const face: PublishedTicketFace = {
    kind: PUBLISHED_TICKET_FACE_KIND,
    designKind: TICKET_DESIGN_KIND,
    productType: TICKET_PRODUCT_TYPE,
    version: PUBLISHED_VERSION,
    payments: PUBLISHING_PAYMENTS,
    publishedAt,
    templateKind: frozenSnapshot.templateKind,
    format: frozenSnapshot.format as TicketFormat,
    snapshot: frozenSnapshot,
    eventBinding: {
      eventId: binding.eventId,
      eventTitle: binding.eventTitle,
      venue: binding.venue,
      eventDate: binding.eventDate,
    },
    artwork: assets(frozenSnapshot, "artwork"),
    sponsor: assets(frozenSnapshot, "sponsor"),
  };
  return deepFreeze(face);
}
