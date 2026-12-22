/**
 * Additive binding between commercial ticket issuance and immutable Studio
 * design revisions. Stamps live on EventActivityLog issuance details so legacy
 * orders without a stamp keep cover-only presentation (never silently remapped).
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { EditorSnapshot, TicketFormat } from "@/lib/ticketing-studio/model";
import { assertSnapshot } from "@/lib/ticketing-publishing/validate";

export const ASSIGNMENT_PRODUCT_TYPE = "TICKET_DESIGN_ASSIGNMENT";
export const REVISION_PRODUCT_TYPE = "TICKET_DESIGN_REVISION";

const ASSIGNMENT_KIND = "ticket-design-assignment";
const REVISION_KIND = "ticket-design-revision";

export type DesignStamp = {
  designAssignmentId: string;
  designRevisionId: string;
};

export type OrderDesignPresentation = {
  revisionId: string;
  assignmentId: string;
  templateKind: string;
  format: TicketFormat;
  canvas: EditorSnapshot["schema"]["canvas"];
  blocks: EditorSnapshot["schema"]["blocks"];
  collectionId?: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readStamp(details: Prisma.JsonValue | null | undefined): DesignStamp | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const row = details as { designAssignmentId?: unknown; designRevisionId?: unknown };
  if (typeof row.designAssignmentId !== "string" || typeof row.designRevisionId !== "string") return null;
  if (!row.designAssignmentId.trim() || !row.designRevisionId.trim()) return null;
  return {
    designAssignmentId: row.designAssignmentId,
    designRevisionId: row.designRevisionId,
  };
}

/** Latest assigned design for this event + ticket class owned by the event organizer. */
export async function lookupActiveDesignStamp(
  tx: Prisma.TransactionClient | typeof prisma,
  eventId: string,
  ticketClassId: string
): Promise<DesignStamp | null> {
  const event = await tx.event.findUnique({
    where: { id: eventId },
    select: { organizerId: true },
  });
  if (!event?.organizerId) return null;

  const rows = await tx.studioProject.findMany({
    where: {
      userId: event.organizerId,
      productType: ASSIGNMENT_PRODUCT_TYPE,
      status: "ASSIGNED",
    },
    orderBy: { createdAt: "desc" },
    take: 80,
    select: { id: true, config: true },
  });

  for (const row of rows) {
    const record = asRecord(row.config);
    if (!record || record.kind !== ASSIGNMENT_KIND) continue;
    if (record.eventId !== eventId || record.ticketClassId !== ticketClassId) continue;
    if (typeof record.revisionId !== "string" || !record.revisionId.trim()) continue;
    return {
      designAssignmentId: row.id,
      designRevisionId: record.revisionId,
    };
  }
  return null;
}

/**
 * Resolve the frozen design for an order from its issuance stamp only.
 * Does not fall back to the latest assignment — that would rewrite legacy tickets.
 */
export async function loadStampedOrderDesign(
  eventId: string,
  orderId: string,
  ticketClassId: string
): Promise<OrderDesignPresentation | null> {
  const log = await prisma.eventActivityLog.findFirst({
    where: { eventId, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
    orderBy: { createdAt: "desc" },
    select: { details: true },
  });
  const stamp = readStamp(log?.details ?? null);
  if (!stamp) return null;

  const assignment = await prisma.studioProject.findFirst({
    where: {
      id: stamp.designAssignmentId,
      productType: ASSIGNMENT_PRODUCT_TYPE,
      status: "ASSIGNED",
    },
    select: { id: true, userId: true, config: true },
  });
  if (!assignment) return null;
  const assignmentDoc = asRecord(assignment.config);
  if (
    !assignmentDoc ||
    assignmentDoc.kind !== ASSIGNMENT_KIND ||
    assignmentDoc.eventId !== eventId ||
    assignmentDoc.ticketClassId !== ticketClassId ||
    assignmentDoc.revisionId !== stamp.designRevisionId
  ) {
    return null;
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { organizerId: true },
  });
  if (!event?.organizerId || assignment.userId !== event.organizerId) {
    return null;
  }

  const revision = await prisma.studioProject.findFirst({
    where: {
      id: stamp.designRevisionId,
      userId: event.organizerId,
      productType: REVISION_PRODUCT_TYPE,
      status: "PUBLISHED",
    },
    select: { id: true, config: true },
  });
  if (!revision) return null;
  const revisionDoc = asRecord(revision.config);
  if (!revisionDoc || revisionDoc.kind !== REVISION_KIND) return null;
  const snapshot = revisionDoc.snapshot as EditorSnapshot;
  try {
    assertSnapshot(snapshot);
  } catch {
    return null;
  }

  return {
    revisionId: revision.id,
    assignmentId: assignment.id,
    templateKind: snapshot.templateKind,
    format: snapshot.format,
    canvas: snapshot.schema.canvas,
    blocks: snapshot.schema.blocks,
  };
}

/** Merge stamp fields into an issuance details object without dropping credentials. */
export function withDesignStamp<T extends Record<string, unknown>>(
  details: T,
  stamp: DesignStamp | null
): T & Partial<DesignStamp> {
  if (!stamp) return details;
  return {
    ...details,
    designAssignmentId: stamp.designAssignmentId,
    designRevisionId: stamp.designRevisionId,
  };
}
