import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateBrandedQrPng } from "@/lib/qr/branded-qr-generator";
import { QR_DEFAULT_SIZE } from "@/lib/qr/qr-constants";
import { QR_TYPES } from "@/lib/qr/qr-types";
import { buildVerifyUrl } from "@/lib/qr/parse-qr-payload";
import {
  TICKET_QR_PREVIEW_SENTINEL,
  TicketPublishingError,
  personalize,
  publishDesign,
  renderIssuedCredential,
  type HolderRecord,
  type PublishedTicketFace,
  type TicketVariableMap,
} from "@/lib/ticketing-publishing";
import { cloneData } from "@/lib/ticketing-publishing/freeze";
import { assertSnapshot } from "@/lib/ticketing-publishing/validate";
import type { EditorSnapshot } from "@/lib/ticketing-studio/model";
import { isPremiumTemplateId } from "@/lib/ticketing-studio/catalog";
import { assertPremiumDesignEntitlement, readIssuanceEntitled } from "@/lib/tickets/sales-activation";
import { DraftAccessError, getTicketDraft } from "@/services/ticketing-studio/draft.service";
import { qrService } from "@/services/qr/qr.service";

export const REVISION_PRODUCT_TYPE = "TICKET_DESIGN_REVISION";
export const ASSIGNMENT_PRODUCT_TYPE = "TICKET_DESIGN_ASSIGNMENT";
export const ISSUED_PRODUCT_TYPE = "TICKET_DESIGN_ISSUED";

const REVISION_KIND = "ticket-design-revision";
const ASSIGNMENT_KIND = "ticket-design-assignment";
const ISSUED_KIND = "ticket-design-issued";

const SYNTHETIC_HOLDER_NAME = "Synthetic Holder";
const SYNTHETIC_GATE = "A";
const SYNTHETIC_SECTION = "General";
const SYNTHETIC_ROW = "1";
const SYNTHETIC_SEAT = "1";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export class PublishingAccessError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PublishingAccessError";
  }
}

interface RevisionDocument {
  kind: typeof REVISION_KIND;
  draftId: string;
  sequence: number;
  publishedAt: string;
  snapshot: EditorSnapshot;
}

interface AssignmentDocument {
  kind: typeof ASSIGNMENT_KIND;
  revisionId: string;
  eventId: string;
  ticketClassId: string;
  ticketClass: string;
  face: PublishedTicketFace;
}

interface IssuedDocument {
  kind: typeof ISSUED_KIND;
  revisionId: string;
  assignmentId: string;
  eventId: string;
  ticketClassId: string;
  qrCodeId: string;
  face: PublishedTicketFace;
  variables: TicketVariableMap;
}

export interface PublishedRevision {
  id: string;
  draftId: string;
  sequence: number;
  publishedAt: string;
  templateKind: string;
  format: string;
  snapshot: EditorSnapshot;
}

export interface PublishedAssignment {
  id: string;
  revisionId: string;
  eventId: string;
  ticketClassId: string;
  ticketClass: string;
  face: PublishedTicketFace;
}

export interface IssuedTicketDesign {
  id: string;
  revisionId: string;
  assignmentId: string;
  eventId: string;
  ticketClassId: string;
  qrCodeId: string;
  face: PublishedTicketFace;
  variables: TicketVariableMap;
}

function cloneJson<T>(value: T): T {
  return cloneData(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function formatEventDate(value: Date): string {
  return `${value.getUTCDate()} ${MONTHS[value.getUTCMonth()]} ${value.getUTCFullYear()}`;
}

function readRevision(config: Prisma.JsonValue): RevisionDocument {
  const record = asRecord(config);
  if (!record || record.kind !== REVISION_KIND || typeof record.draftId !== "string" || typeof record.publishedAt !== "string") {
    throw new TicketPublishingError("Published revision is invalid");
  }
  if (typeof record.sequence !== "number" || !Number.isInteger(record.sequence) || record.sequence < 1) {
    throw new TicketPublishingError("Published revision is invalid");
  }
  const snapshot = record.snapshot as EditorSnapshot;
  assertSnapshot(snapshot);
  return {
    kind: REVISION_KIND,
    draftId: record.draftId,
    sequence: record.sequence,
    publishedAt: record.publishedAt,
    snapshot,
  };
}

function readFace(value: unknown): PublishedTicketFace {
  const record = asRecord(value);
  if (!record || record.kind !== "published-ticket-face" || record.version !== 1) {
    throw new TicketPublishingError("Published ticket face is required");
  }
  return value as PublishedTicketFace;
}

function readAssignment(config: Prisma.JsonValue): AssignmentDocument {
  const record = asRecord(config);
  if (!record || record.kind !== ASSIGNMENT_KIND) throw new TicketPublishingError("Assignment is invalid");
  if (typeof record.revisionId !== "string" || typeof record.eventId !== "string" || typeof record.ticketClassId !== "string") {
    throw new TicketPublishingError("Assignment is invalid");
  }
  if (typeof record.ticketClass !== "string" || !record.ticketClass.trim()) {
    throw new TicketPublishingError("Assignment is invalid");
  }
  return {
    kind: ASSIGNMENT_KIND,
    revisionId: record.revisionId,
    eventId: record.eventId,
    ticketClassId: record.ticketClassId,
    ticketClass: record.ticketClass,
    face: readFace(record.face),
  };
}

function readIssued(config: Prisma.JsonValue): IssuedDocument {
  const record = asRecord(config);
  if (!record || record.kind !== ISSUED_KIND) throw new TicketPublishingError("Issued ticket design is invalid");
  if (typeof record.revisionId !== "string" || typeof record.assignmentId !== "string") {
    throw new TicketPublishingError("Issued ticket design is invalid");
  }
  if (typeof record.eventId !== "string" || typeof record.ticketClassId !== "string" || typeof record.qrCodeId !== "string") {
    throw new TicketPublishingError("Issued ticket design is invalid");
  }
  const variables = record.variables as TicketVariableMap;
  if (!variables || variables["{{qr_credential}}"] !== TICKET_QR_PREVIEW_SENTINEL) {
    throw new TicketPublishingError("Issued credential must not be stored in the design");
  }
  return {
    kind: ISSUED_KIND,
    revisionId: record.revisionId,
    assignmentId: record.assignmentId,
    eventId: record.eventId,
    ticketClassId: record.ticketClassId,
    qrCodeId: record.qrCodeId,
    face: readFace(record.face),
    variables,
  };
}

function presentRevision(id: string, document: RevisionDocument): PublishedRevision {
  return {
    id,
    draftId: document.draftId,
    sequence: document.sequence,
    publishedAt: document.publishedAt,
    templateKind: document.snapshot.templateKind,
    format: document.snapshot.format,
    snapshot: document.snapshot,
  };
}

function presentAssignment(id: string, document: AssignmentDocument): PublishedAssignment {
  return {
    id,
    revisionId: document.revisionId,
    eventId: document.eventId,
    ticketClassId: document.ticketClassId,
    ticketClass: document.ticketClass,
    face: document.face,
  };
}

function presentIssued(id: string, document: IssuedDocument): IssuedTicketDesign {
  return {
    id,
    revisionId: document.revisionId,
    assignmentId: document.assignmentId,
    eventId: document.eventId,
    ticketClassId: document.ticketClassId,
    qrCodeId: document.qrCodeId,
    face: document.face,
    variables: document.variables,
  };
}

async function owned(userId: string, id: string, productType: string, missing: string) {
  const row = await prisma.studioProject.findFirst({ where: { id, userId, productType } });
  if (!row) throw new PublishingAccessError(missing, 404);
  return row;
}

function designTemplateCandidates(snapshot: EditorSnapshot): string[] {
  const ids = [snapshot.templateKind, snapshot.schema?.template_id];
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0))];
}

/** Premium catalog designs and premium ticket templates cannot be published without an existing entitlement. */
async function assertOrganizerCanPublishDesign(userId: string, snapshot: EditorSnapshot) {
  const candidates = designTemplateCandidates(snapshot);
  const stored = candidates.length
    ? await prisma.designTemplate.findMany({
        where: {
          id: { in: candidates },
          isPremium: true,
          OR: [{ productType: "TICKET" }, { supportsTicket: true }],
        },
        select: { id: true },
      })
    : [];
  const premiumTemplateIds = [
    ...new Set([...candidates.filter((id) => isPremiumTemplateId(id)), ...stored.map((row) => row.id)]),
  ];
  if (premiumTemplateIds.length === 0) return;

  const [purchases, packaged, flagged] = await Promise.all([
    prisma.templatePurchase.findMany({
      where: { userId, templateId: { in: premiumTemplateIds } },
      select: { templateId: true },
    }),
    prisma.event.findFirst({
      where: { organizerId: userId, package: { ticketLimit: { gt: 0 } } },
      select: { package: { select: { ticketLimit: true } } },
    }),
    prisma.ticket.findMany({
      where: { event: { organizerId: userId }, eligibilityJson: { contains: "issuanceEntitled" } },
      select: { eligibilityJson: true },
      take: 20,
    }),
  ]);

  try {
    assertPremiumDesignEntitlement({
      premiumTemplateIds,
      purchasedTemplateIds: purchases.map((row) => row.templateId),
      packageTicketLimit: packaged?.package?.ticketLimit ?? null,
      issuanceEntitled: flagged.some((row) => readIssuanceEntitled(row.eligibilityJson)),
    });
  } catch (error) {
    throw new TicketPublishingError(error instanceof Error ? error.message : "Premium ticket design is not entitled");
  }
}

async function loadDraft(userId: string, draftId: string) {
  try {
    return await getTicketDraft(userId, draftId);
  } catch (error) {
    if (error instanceof DraftAccessError) throw new PublishingAccessError(error.message, error.status);
    throw error;
  }
}

export function assertNoCallerFields(body: unknown): void {
  if (body == null) return;
  if (typeof body !== "object" || Array.isArray(body)) {
    throw new TicketPublishingError("Locked ticket fields are server-controlled");
  }
  if (Object.keys(body as Record<string, unknown>).length > 0) {
    throw new TicketPublishingError("Locked ticket fields are server-controlled");
  }
}

/** Freeze the saved draft. A later edit publishes a new row and does not update this one. */
export async function publishRevision(userId: string, draftId: string): Promise<PublishedRevision> {
  const draft = await loadDraft(userId, draftId);
  const snapshot = cloneJson(draft.document.snapshot);
  assertSnapshot(snapshot);
  await assertOrganizerCanPublishDesign(userId, snapshot);
  const prior = await prisma.studioProject.findMany({
    where: { userId, productType: REVISION_PRODUCT_TYPE },
    select: { config: true },
  });
  const sequence = prior.filter((row) => {
    const record = asRecord(row.config);
    return record?.draftId === draftId && record.kind === REVISION_KIND;
  }).length + 1;
  const document: RevisionDocument = {
    kind: REVISION_KIND,
    draftId,
    sequence,
    publishedAt: new Date().toISOString(),
    snapshot,
  };
  const row = await prisma.studioProject.create({
    data: {
      userId,
      name: `${draft.name} revision ${sequence}`.slice(0, 180),
      productType: REVISION_PRODUCT_TYPE,
      status: "PUBLISHED",
      config: cloneJson(document) as unknown as Prisma.InputJsonValue,
    },
    select: { id: true },
  });
  return presentRevision(row.id, document);
}

export async function getRevision(userId: string, revisionId: string): Promise<PublishedRevision> {
  const row = await owned(userId, revisionId, REVISION_PRODUCT_TYPE, "Revision not found");
  return presentRevision(row.id, readRevision(row.config));
}

export async function listOwnedPublishingCatalog(userId: string) {
  const events = await prisma.event.findMany({
    where: { organizerId: userId },
    orderBy: { startDate: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      venueName: true,
      startDate: true,
      tickets: {
        where: { status: { not: "CANCELLED" } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, offerClass: true, userId: true },
      },
    },
  });
  return events.map((event) => ({
    id: event.id,
    title: event.title,
    venue: event.venueName,
    classes: event.tickets
      .filter((ticket) => !ticket.userId || ticket.userId === userId)
      .map((ticket) => ({ id: ticket.id, name: ticket.name, offerClass: ticket.offerClass })),
  }));
}

/** Bind a published revision to an event and ticket class this organizer already owns. */
export async function assignRevision(userId: string, revisionId: string, eventId: string, ticketClassId: string): Promise<PublishedAssignment> {
  if (!eventId?.trim() || !ticketClassId?.trim()) {
    throw new TicketPublishingError("Event and ticket class are required");
  }
  const revisionRow = await owned(userId, revisionId, REVISION_PRODUCT_TYPE, "Revision not found");
  const revision = readRevision(revisionRow.config);
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizerId: userId },
    select: { id: true, title: true, venueName: true, startDate: true },
  });
  if (!event) throw new PublishingAccessError("Event not found", 404);
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketClassId, eventId: event.id, status: { not: "CANCELLED" } },
    select: { id: true, name: true, userId: true, offerClass: true },
  });
  if (!ticket || (ticket.userId && ticket.userId !== userId)) {
    throw new PublishingAccessError("Ticket class not found", 404);
  }
  const face = publishDesign(cloneJson(revision.snapshot), {
    eventId: event.id,
    eventTitle: event.title.trim().slice(0, 200),
    venue: event.venueName?.trim() || "Venue to be announced",
    eventDate: formatEventDate(event.startDate),
    publishedAt: revision.publishedAt,
  });
  const document: AssignmentDocument = {
    kind: ASSIGNMENT_KIND,
    revisionId: revisionRow.id,
    eventId: event.id,
    ticketClassId: ticket.id,
    ticketClass: ticket.name.trim(),
    face: cloneJson(face),
  };
  const row = await prisma.studioProject.create({
    data: {
      userId,
      name: `${revisionRow.name} assignment`.slice(0, 180),
      productType: ASSIGNMENT_PRODUCT_TYPE,
      status: "ASSIGNED",
      config: cloneJson(document) as unknown as Prisma.InputJsonValue,
    },
    select: { id: true },
  });
  const storedRevision = await prisma.studioProject.findFirst({
    where: { id: revisionRow.id, userId, productType: REVISION_PRODUCT_TYPE },
    select: { config: true, updatedAt: true },
  });
  if (!storedRevision || storedRevision.updatedAt.getTime() !== revisionRow.updatedAt.getTime()) {
    throw new TicketPublishingError("Published revision was modified");
  }
  if (JSON.stringify(storedRevision.config) !== JSON.stringify(revisionRow.config)) {
    throw new TicketPublishingError("Published revision was modified");
  }
  return presentAssignment(row.id, document);
}

export async function getAssignment(userId: string, assignmentId: string): Promise<PublishedAssignment> {
  const row = await owned(userId, assignmentId, ASSIGNMENT_PRODUCT_TYPE, "Assignment not found");
  return presentAssignment(row.id, readAssignment(row.config));
}

function holderFromVariables(variables: TicketVariableMap): HolderRecord {
  return {
    ticketHolder: variables["{{ticket_holder}}"],
    entryGate: variables["{{entry_gate}}"],
    section: variables["{{section}}"],
    row: variables["{{row}}"],
    seat: variables["{{seat}}"],
    ticketClass: variables["{{ticket_class}}"],
  };
}

/**
 * Issue one synthetic holder ticket. Locked fields come from the event, the
 * ticket class, and this server. The admission token stays on QrCode.
 */
export async function issueHolderTicket(userId: string, assignmentId: string, body?: unknown): Promise<IssuedTicketDesign> {
  assertNoCallerFields(body);
  const assignmentRow = await owned(userId, assignmentId, ASSIGNMENT_PRODUCT_TYPE, "Assignment not found");
  const assignment = readAssignment(assignmentRow.config);
  const event = await prisma.event.findFirst({
    where: { id: assignment.eventId, organizerId: userId },
    select: { id: true },
  });
  if (!event) throw new PublishingAccessError("Event not found", 404);
  const ticket = await prisma.ticket.findFirst({
    where: { id: assignment.ticketClassId, eventId: event.id, status: { not: "CANCELLED" } },
    select: { id: true, name: true, userId: true, qrToken: true, status: true, soldCount: true },
  });
  if (!ticket || (ticket.userId && ticket.userId !== userId)) {
    throw new PublishingAccessError("Ticket class not found", 404);
  }
  const holder: HolderRecord = {
    ticketHolder: SYNTHETIC_HOLDER_NAME,
    entryGate: SYNTHETIC_GATE,
    section: SYNTHETIC_SECTION,
    row: SYNTHETIC_ROW,
    seat: SYNTHETIC_SEAT,
    ticketClass: ticket.name.trim(),
  };
  const face = cloneJson(assignment.face);
  const variables = personalize(face, holder);
  if (variables["{{qr_credential}}"] !== TICKET_QR_PREVIEW_SENTINEL) {
    throw new TicketPublishingError("QR credential must stay the design preview sentinel in this phase");
  }
  const minted = await qrService.createTicketQr(event.id, ticket.id, { rotateClassToken: false });
  const afterMint = await prisma.ticket.findUnique({
    where: { id: ticket.id },
    select: { status: true, soldCount: true, qrToken: true },
  });
  if (!afterMint || afterMint.status !== ticket.status || afterMint.soldCount !== ticket.soldCount || afterMint.qrToken !== ticket.qrToken) {
    await prisma.qrCode.delete({ where: { id: minted.qrCode.id } }).catch(() => undefined);
    throw new TicketPublishingError("Issuing a holder ticket cannot change the class token, sales status, or inventory");
  }
  const document: IssuedDocument = {
    kind: ISSUED_KIND,
    revisionId: assignment.revisionId,
    assignmentId: assignmentRow.id,
    eventId: event.id,
    ticketClassId: ticket.id,
    qrCodeId: minted.qrCode.id,
    face,
    variables: cloneJson(variables),
  };
  const encoded = JSON.stringify(document);
  if (encoded.includes(minted.token) || encoded.includes(TICKET_QR_PREVIEW_SENTINEL) === false) {
    await prisma.qrCode.delete({ where: { id: minted.qrCode.id } }).catch(() => undefined);
    await prisma.ticket.update({ where: { id: ticket.id }, data: { qrToken: ticket.qrToken, status: ticket.status, soldCount: ticket.soldCount } });
    throw new TicketPublishingError("Issued credential must not be stored in the design");
  }
  const row = await prisma.studioProject.create({
    data: {
      userId,
      name: `${assignmentRow.name} issued`.slice(0, 180),
      productType: ISSUED_PRODUCT_TYPE,
      status: "ISSUED",
      config: cloneJson(document) as unknown as Prisma.InputJsonValue,
    },
    select: { id: true, config: true },
  });
  if (JSON.stringify(row.config).includes(minted.token)) {
    await prisma.studioProject.delete({ where: { id: row.id } });
    await prisma.qrCode.delete({ where: { id: minted.qrCode.id } }).catch(() => undefined);
    throw new TicketPublishingError("Issued credential must not be stored in the design");
  }
  const { recordDesignStudioCredential } = await import("@/services/tickets/ticket-issuance");
  await recordDesignStudioCredential(event.id, minted.qrCode.id);
  return presentIssued(row.id, document);
}

export async function getIssued(userId: string, issuedId: string): Promise<IssuedTicketDesign> {
  const row = await owned(userId, issuedId, ISSUED_PRODUCT_TYPE, "Issued ticket not found");
  return presentIssued(row.id, readIssued(row.config));
}

/** Draw the admission QR from the QrCode row. The token is not taken from the request. */
export async function renderIssuedTicketPng(userId: string, issuedId: string): Promise<Buffer> {
  const issued = await getIssued(userId, issuedId);
  const qr = await prisma.qrCode.findFirst({
    where: {
      id: issued.qrCodeId,
      eventId: issued.eventId,
      ticketId: issued.ticketClassId,
      type: QR_TYPES.TICKET,
      isRevoked: false,
    },
    select: { token: true },
  });
  if (!qr) throw new PublishingAccessError("Admission credential not found", 404);
  const drawn = renderIssuedCredential(issued.face, holderFromVariables(issued.variables), qr.token);
  if (drawn["{{qr_credential}}"] !== qr.token || drawn["{{qr_credential}}"] === TICKET_QR_PREVIEW_SENTINEL) {
    throw new TicketPublishingError("Issued credential must be issued by the server");
  }
  const payload = buildVerifyUrl(qr.token);
  if (!payload.includes(qr.token) || payload.includes(TICKET_QR_PREVIEW_SENTINEL)) {
    throw new TicketPublishingError("Issued credential must be issued by the server");
  }
  return generateBrandedQrPng(payload, null, QR_DEFAULT_SIZE, "guide");
}
