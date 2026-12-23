import type { TemplateBlock } from "@/types/template-engine";
import type { EditorSnapshot } from "@/lib/ticketing-studio/model";
import {
  ALLOWED_BLOCK_TYPES,
  BINDING_KEYS,
  BLOCK_LIMIT,
  FORBIDDEN_KEYS,
  HOLDER_KEYS,
  LOCKED_TEXT_KEYS,
  LOCKED_VARIABLES,
  SNAPSHOT_BYTE_LIMIT,
  TICKET_FORMATS,
  TICKET_PRODUCT_TYPE,
  TICKET_QR_PREVIEW_SENTINEL,
  type LockedVariable,
  type TicketFormat,
} from "./constants";
import { TicketPublishingError } from "./errors";
import type { EventBinding, HolderRecord } from "./types";

const LOCKED_VARIABLE_SET = new Set<string>(LOCKED_VARIABLES);

function isInventoryKey(key: string): boolean {
  return key === "inventory" || key.startsWith("inventory");
}

function rejectForbiddenKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key) || isInventoryKey(key)) {
    throw new TicketPublishingError("Ticket publishing cannot include pricing, ownership, inventory, or admission data");
  }
  if (key === "__proto__" || key === "constructor" || key === "prototype") {
    throw new TicketPublishingError("Ticket snapshot is invalid");
  }
}

/** Walk a value and reject payment, inventory, ownership, and admission keys. */
export function assertNoForbidden(value: unknown, depth = 0): void {
  if (typeof value === "function" || typeof value === "symbol") {
    throw new TicketPublishingError("Ticket snapshot is invalid");
  }
  if (!value || typeof value !== "object") return;
  if (depth > 12) throw new TicketPublishingError("Ticket snapshot is too deep");
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new TicketPublishingError("Ticket snapshot is invalid");
  }
  if (Array.isArray(value)) {
    for (const item of value) assertNoForbidden(item, depth + 1);
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    rejectForbiddenKey(key);
    assertNoForbidden(nested, depth + 1);
  }
}

function isFormat(value: string): value is TicketFormat {
  return value === "portrait" || value === "landscape" || value === "compact";
}

function isAnimatedQr(block: TemplateBlock): boolean {
  if (block.motion) return true;
  const extra = block as TemplateBlock & { animated?: unknown };
  if (extra.animated === true) return true;
  const content = (block.content ?? "").toLowerCase();
  return content.includes(".gif") || content.includes(".apng") || content.includes("animated");
}

export function assertPreviewQr(blocks: readonly TemplateBlock[]): void {
  const qrs = blocks.filter((block) => block.type === "qr");
  if (qrs.length === 0) throw new TicketPublishingError("Ticket face is missing the preview QR");
  for (const qr of qrs) {
    if (isAnimatedQr(qr)) throw new TicketPublishingError("Ticket face cannot publish an animated QR");
    const content = qr.content?.trim() ?? "";
    if (qr.locked !== true || qr.variable !== "{{qr_credential}}" || content.length > 0 || qr.visible === false) {
      throw new TicketPublishingError("Ticket face must keep the protected preview QR");
    }
  }
}

function assertLockedPlaceholders(blocks: readonly TemplateBlock[]): void {
  for (const block of blocks) {
    if (!block.variable || !LOCKED_VARIABLE_SET.has(block.variable)) continue;
    if (block.locked !== true) {
      throw new TicketPublishingError("Locked ticket fields must stay locked");
    }
    if (block.type === "qr") continue;
    if (block.content && !block.content.includes(block.variable)) {
      throw new TicketPublishingError("Locked ticket fields must keep their placeholders");
    }
  }
}

export function assertSnapshot(snapshot: EditorSnapshot): void {
  assertNoForbidden(snapshot);
  if (!snapshot || typeof snapshot !== "object") throw new TicketPublishingError("Ticket snapshot is missing");
  if (typeof snapshot.format !== "string" || !isFormat(snapshot.format)) {
    throw new TicketPublishingError("Ticket snapshot format is invalid");
  }
  if (typeof snapshot.templateKind !== "string" || !snapshot.templateKind.trim() || snapshot.templateKind.length > 80) {
    throw new TicketPublishingError("Ticket snapshot template is invalid");
  }
  const schema = snapshot.schema;
  if (!schema || schema.productType !== TICKET_PRODUCT_TYPE || !schema.canvas || !Array.isArray(schema.blocks)) {
    throw new TicketPublishingError("Ticket snapshot must be a TICKET_DESIGN");
  }
  const expected = TICKET_FORMATS[snapshot.format];
  if (schema.canvas.width !== expected.width || schema.canvas.height !== expected.height) {
    throw new TicketPublishingError("Ticket canvas does not match the selected format");
  }
  if (schema.blocks.length === 0 || schema.blocks.length > BLOCK_LIMIT) {
    throw new TicketPublishingError("Ticket snapshot blocks are invalid");
  }
  for (const block of schema.blocks) {
    if (!block || typeof block.id !== "string" || !block.id.trim()) {
      throw new TicketPublishingError("Ticket snapshot block is invalid");
    }
    if (typeof block.type !== "string" || !ALLOWED_BLOCK_TYPES.has(block.type)) {
      throw new TicketPublishingError("Ticket snapshot block is invalid");
    }
    if (typeof block.key !== "string" || !block.key.trim()) {
      throw new TicketPublishingError("Ticket snapshot block is invalid");
    }
    if (!Number.isFinite(block.x) || !Number.isFinite(block.y)) {
      throw new TicketPublishingError("Ticket snapshot block is invalid");
    }
  }
  assertPreviewQr(schema.blocks);
  assertLockedPlaceholders(schema.blocks);
  let encoded = "";
  try {
    encoded = JSON.stringify(snapshot);
  } catch {
    throw new TicketPublishingError("Ticket snapshot is invalid");
  }
  if (encoded.length > SNAPSHOT_BYTE_LIMIT) throw new TicketPublishingError("Ticket snapshot is too large");
}

function requireText(value: unknown, label: string, max: number, allowEmpty: boolean): string {
  if (typeof value !== "string") throw new TicketPublishingError(`${label} is required`);
  const trimmed = value.trim();
  if (!allowEmpty && !trimmed) throw new TicketPublishingError(`${label} is required`);
  if (trimmed.length > max) throw new TicketPublishingError(`${label} is too long`);
  return trimmed;
}

export function assertEventBinding(binding: EventBinding): {
  eventId: string;
  eventTitle: string;
  venue: string;
  eventDate: string;
  publishedAt?: string;
} {
  if (!binding || typeof binding !== "object" || Array.isArray(binding)) {
    throw new TicketPublishingError("Event binding is missing");
  }
  assertNoForbidden(binding);
  for (const key of Object.keys(binding)) {
    if (!BINDING_KEYS.has(key)) throw new TicketPublishingError("Event binding has an unsupported field");
  }
  const publishedAt = binding.publishedAt === undefined
    ? undefined
    : requireText(binding.publishedAt, "Published time", 40, false);
  if (publishedAt && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(publishedAt)) {
    throw new TicketPublishingError("Published time is invalid");
  }
  return {
    eventId: requireText(binding.eventId, "Event id", 80, false),
    eventTitle: requireText(binding.eventTitle, "Event title", 200, false),
    venue: requireText(binding.venue, "Venue", 200, false),
    eventDate: requireText(binding.eventDate, "Event date", 120, false),
    publishedAt,
  };
}

function canonicalKey(key: string): string {
  return key.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function assertHolderText(text: unknown): void {
  if (text === undefined) return;
  if (!text || typeof text !== "object" || Array.isArray(text)) {
    throw new TicketPublishingError("Holder-supplied text is invalid");
  }
  const entries = Object.entries(text as Record<string, unknown>);
  if (entries.length > 20) throw new TicketPublishingError("Holder-supplied text is invalid");
  for (const [key, value] of entries) {
    if (typeof value !== "string" || key.length > 80 || value.length > 500) {
      throw new TicketPublishingError("Holder-supplied text is invalid");
    }
    rejectForbiddenKey(key);
    const canonical = canonicalKey(key);
    if (LOCKED_TEXT_KEYS.has(canonical)) {
      throw new TicketPublishingError("Holder-supplied text cannot override locked ticket fields");
    }
    const haystack = value.toLowerCase();
    if (LOCKED_VARIABLES.some((token) => haystack.includes(token))) {
      throw new TicketPublishingError("Holder-supplied text cannot override locked ticket fields");
    }
  }
}

export function assertHolder(holder: HolderRecord): {
  ticketHolder: string;
  entryGate: string;
  section: string;
  row: string;
  seat: string;
  ticketClass: string;
  qrCredential?: string;
} {
  if (!holder || typeof holder !== "object" || Array.isArray(holder)) {
    throw new TicketPublishingError("Holder record is missing");
  }
  assertNoForbidden(holder);
  for (const key of Object.keys(holder)) {
    if (!HOLDER_KEYS.has(key)) {
      throw new TicketPublishingError("Holder-supplied text cannot override locked ticket fields");
    }
  }
  assertHolderText(holder.text);
  let qrCredential: string | undefined;
  if (holder.qrCredential !== undefined) {
    if (typeof holder.qrCredential !== "string") {
      throw new TicketPublishingError("QR credential must stay the design preview sentinel in this phase");
    }
    if (holder.qrCredential !== TICKET_QR_PREVIEW_SENTINEL) {
      throw new TicketPublishingError("QR credential must stay the design preview sentinel in this phase");
    }
    qrCredential = TICKET_QR_PREVIEW_SENTINEL;
  }
  return {
    ticketHolder: requireText(holder.ticketHolder, "Ticket holder", 200, false),
    entryGate: requireText(holder.entryGate, "Entry gate", 80, true),
    section: requireText(holder.section, "Section", 80, true),
    row: requireText(holder.row, "Row", 40, true),
    seat: requireText(holder.seat, "Seat", 40, true),
    ticketClass: requireText(holder.ticketClass, "Ticket class", 80, false),
    qrCredential,
  };
}

export function isLockedVariable(value: string): value is LockedVariable {
  return LOCKED_VARIABLE_SET.has(value);
}
