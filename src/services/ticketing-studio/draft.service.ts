import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { paginatedResult, parsePaginationInput } from "@/lib/pagination";
import {
  TICKET_PRODUCT_TYPE,
  readTicketDesignDocument,
  type TicketDesignDocument,
} from "@/lib/ticketing-studio/model";
import { assertOrganizerCanPublishDesign } from "@/services/ticketing-studio/premium-entitlement";

export class DraftAccessError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function toJson(document: TicketDesignDocument): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(document)) as Prisma.InputJsonValue;
}

function summarize(row: { id: string; name: string; status: string; updatedAt: Date; config: Prisma.JsonValue }) {
  const document = readTicketDesignDocument(row.config);
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
    format: document.snapshot.format,
    templateKind: document.snapshot.templateKind,
  };
}

export async function listTicketDrafts(userId: string, pageInput?: number, limitInput?: number) {
  const { page, limit, skip } = parsePaginationInput(
    { page: pageInput, limit: limitInput },
    { limit: 12, maxLimit: 24 }
  );
  const where = { userId, productType: TICKET_PRODUCT_TYPE };
  const [total, rows] = await Promise.all([
    prisma.studioProject.count({ where }),
    prisma.studioProject.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
      select: { id: true, name: true, status: true, updatedAt: true, config: true },
    }),
  ]);
  return paginatedResult(rows.map(summarize), total, page, limit);
}

export async function createTicketDraft(userId: string, document: TicketDesignDocument) {
  const parsed = readTicketDesignDocument({ ...document, updatedAt: new Date().toISOString() });
  await assertOrganizerCanPublishDesign(userId, parsed.snapshot);
  const row = await prisma.studioProject.create({
    data: {
      userId,
      name: parsed.name,
      productType: TICKET_PRODUCT_TYPE,
      status: "DRAFT",
      config: toJson(parsed),
    },
    select: { id: true, name: true, updatedAt: true, config: true },
  });
  return {
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt.toISOString(),
    document: readTicketDesignDocument(row.config),
  };
}

async function ownedDraft(userId: string, id: string) {
  const row = await prisma.studioProject.findFirst({
    where: { id, userId, productType: TICKET_PRODUCT_TYPE },
  });
  if (!row) throw new DraftAccessError("Draft not found", 404);
  return row;
}

export async function getTicketDraft(userId: string, id: string) {
  const row = await ownedDraft(userId, id);
  return {
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt.toISOString(),
    document: readTicketDesignDocument(row.config),
  };
}

export async function updateTicketDraft(userId: string, id: string, document: TicketDesignDocument) {
  await ownedDraft(userId, id);
  const parsed = readTicketDesignDocument({ ...document, updatedAt: new Date().toISOString() });
  await assertOrganizerCanPublishDesign(userId, parsed.snapshot);
  const row = await prisma.studioProject.update({
    where: { id },
    data: {
      name: parsed.name,
      productType: TICKET_PRODUCT_TYPE,
      status: "DRAFT",
      config: toJson(parsed),
    },
    select: { id: true, name: true, updatedAt: true, config: true },
  });
  return {
    id: row.id,
    name: row.name,
    updatedAt: row.updatedAt.toISOString(),
    document: readTicketDesignDocument(row.config),
  };
}
