/**
 * CelePay payment-intent draft.
 *
 * A draft records who would pay whom, an optional amount, a scan namespace, and an expiry.
 * Creating, listing, or cancelling a draft does not post a ledger entry, call a payment
 * provider, or run the sandbox transfer preview. The wallet ledger stays elsewhere.
 */

import { randomUUID } from "node:crypto";
import { clampPage } from "@/lib/pagination";

export const CELEPAY_INTENT_NAMESPACES = [
  "personal_receive",
  "merchant_static",
  "fixed_amount",
  "invoice",
  "payment_request",
  "dynamic_pay",
  "group_contribution",
  "event_payment",
] as const;

export type CelePayIntentNamespace = (typeof CELEPAY_INTENT_NAMESPACES)[number];
export const CELEPAY_INTENT_STATUSES = ["DRAFT", "CANCELLED", "SETTLED"] as const;
export type CelePayIntentStatus = (typeof CELEPAY_INTENT_STATUSES)[number];
export const CELEPAY_INTENT_CURRENCY = "GHS" as const;
export const CELEPAY_INTENT_DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
/** Owned CelePay drafts shown at once. A missing page is not the whole table. */
export const CELEPAY_INTENT_PAGE_SIZE = 20;

export type CelePayIntentPageQuery = {
  skip: number;
  take: number;
  status?: CelePayIntentStatus;
};

export const CELEPAY_INTENT_STORED_FIELDS = [
  "id",
  "ownerUserId",
  "recipientUserId",
  "amountMinor",
  "currency",
  "namespace",
  "status",
  "expiresAt",
  "createdAt",
] as const;

export type CelePayIntentRecord = {
  id: string;
  ownerUserId: string;
  recipientUserId: string;
  amountMinor: number | null;
  currency: typeof CELEPAY_INTENT_CURRENCY;
  namespace: CelePayIntentNamespace;
  status: CelePayIntentStatus;
  expiresAt: string;
  createdAt: string;
};

export interface CelePayIntentRepository {
  insert(record: CelePayIntentRecord): Promise<CelePayIntentRecord | null>;
  listByOwner(ownerUserId: string, query: CelePayIntentPageQuery): Promise<CelePayIntentRecord[]>;
  countByOwner(ownerUserId: string, status?: CelePayIntentStatus): Promise<number>;
  findOwned(ownerUserId: string, id: string): Promise<CelePayIntentRecord | null>;
  findPayable(payerUserId: string, id: string): Promise<CelePayIntentRecord | null>;
  listPayable(payerUserId: string, query: CelePayIntentPageQuery): Promise<CelePayIntentRecord[]>;
  countPayable(payerUserId: string, status?: CelePayIntentStatus): Promise<number>;
  markCancelled(id: string): Promise<CelePayIntentRecord>;
  markSettled(id: string): Promise<CelePayIntentRecord>;
}

type Honesty = {
  journalWritten: false;
  moneyMoved: false;
  providerCalled: false;
};

export type CelePayIntentWrite =
  | (Honesty & {
      httpStatus: 201 | 200;
      persisted: boolean;
      idempotentReplay: boolean;
      code: "DRAFT" | "CANCELLED";
      intent: CelePayIntentRecord;
    })
  | (Honesty & {
      httpStatus: 400 | 404;
      persisted: false;
      idempotentReplay: false;
      code:
        | "UNKNOWN_NAMESPACE"
        | "INVALID_AMOUNT"
        | "INVALID_RECIPIENT"
        | "SELF_RECIPIENT"
        | "INVALID_CURRENCY"
        | "INVALID_EXPIRY"
        | "NOT_OWNED";
      intent: null;
    });

export type CelePayIntentList = Honesty & {
  httpStatus: 200;
  intents: CelePayIntentRecord[];
  page: number;
  pages: number;
  total: number;
  limit: number;
};

const NAMESPACE_SET = new Set<string>(CELEPAY_INTENT_NAMESPACES);

function honesty(): Honesty {
  return { journalWritten: false, moneyMoved: false, providerCalled: false };
}

function refused(
  httpStatus: 400 | 404,
  code: Extract<CelePayIntentWrite, { intent: null }>["code"]
): CelePayIntentWrite {
  return {
    httpStatus,
    persisted: false,
    idempotentReplay: false,
    code,
    intent: null,
    ...honesty(),
  };
}

/** Signed-in user id only. Anonymous and blank callers are refused. */
export function intentActorId(sessionUserId: string | null | undefined): string | null {
  if (typeof sessionUserId !== "string") return null;
  const id = sessionUserId.trim();
  return id.length > 0 ? id : null;
}

export function isCelePayIntentNamespace(value: unknown): value is CelePayIntentNamespace {
  return typeof value === "string" && NAMESPACE_SET.has(value);
}

function parseAmount(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) return undefined;
  return value;
}

function parseCurrency(value: unknown): typeof CELEPAY_INTENT_CURRENCY | null {
  if (value === undefined || value === null || value === "") return CELEPAY_INTENT_CURRENCY;
  if (typeof value !== "string") return null;
  return value.trim().toUpperCase() === CELEPAY_INTENT_CURRENCY ? CELEPAY_INTENT_CURRENCY : null;
}

function parseUserId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  if (id.length < 1 || id.length > 80) return null;
  return id;
}

function parseExpiry(value: unknown, now: Date): string | null {
  if (value === undefined || value === null || value === "") {
    return new Date(now.getTime() + CELEPAY_INTENT_DEFAULT_TTL_MS).toISOString();
  }
  if (typeof value !== "string") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() <= now.getTime()) return null;
  return date.toISOString();
}

function ownedRecord(record: CelePayIntentRecord | null, ownerUserId: string): CelePayIntentRecord | null {
  if (!record || record.ownerUserId !== ownerUserId) return null;
  return record;
}

export async function createCelePayIntent(
  input: {
    ownerUserId: string;
    recipientUserId: unknown;
    amountMinor: unknown;
    currency?: unknown;
    namespace: unknown;
    expiresAt?: unknown;
  },
  repo: CelePayIntentRepository,
  now: () => Date = () => new Date(),
  newId: () => string = () => randomUUID()
): Promise<CelePayIntentWrite> {
  const actor = intentActorId(input.ownerUserId);
  if (!actor) throw new Error("A signed-in owner is required.");

  if (!isCelePayIntentNamespace(input.namespace)) return refused(400, "UNKNOWN_NAMESPACE");

  const amountMinor = parseAmount(input.amountMinor);
  if (amountMinor === undefined) return refused(400, "INVALID_AMOUNT");

  const currency = parseCurrency(input.currency);
  if (!currency) return refused(400, "INVALID_CURRENCY");

  const recipientUserId = parseUserId(input.recipientUserId);
  if (!recipientUserId) return refused(400, "INVALID_RECIPIENT");
  if (recipientUserId === actor) return refused(400, "SELF_RECIPIENT");

  const stamp = now();
  const expiresAt = parseExpiry(input.expiresAt, stamp);
  if (!expiresAt) return refused(400, "INVALID_EXPIRY");

  const draft: CelePayIntentRecord = {
    id: newId(),
    ownerUserId: actor,
    recipientUserId,
    amountMinor,
    currency,
    namespace: input.namespace,
    status: "DRAFT",
    expiresAt,
    createdAt: stamp.toISOString(),
  };

  const saved = await repo.insert(draft);
  if (!saved || saved.ownerUserId !== actor || saved.status !== "DRAFT") {
    return refused(400, "INVALID_RECIPIENT");
  }

  return {
    httpStatus: 201,
    persisted: true,
    idempotentReplay: false,
    code: "DRAFT",
    intent: saved,
    ...honesty(),
  };
}

export async function listCelePayIntents(
  ownerUserId: string,
  repo: CelePayIntentRepository,
  input?: { page?: number | string | null; status?: CelePayIntentStatus }
): Promise<CelePayIntentList> {
  const actor = intentActorId(ownerUserId);
  if (!actor) throw new Error("A signed-in owner is required.");
  const status = input?.status;
  const total = Math.max(0, await repo.countByOwner(actor, status));
  const limit = CELEPAY_INTENT_PAGE_SIZE;
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  const requested =
    typeof input?.page === "string" && input.page.trim()
      ? clampPage(Number.parseInt(input.page, 10))
      : clampPage(typeof input?.page === "number" ? input.page : 1);
  const page = Math.min(requested, pages);
  const rows = await repo.listByOwner(actor, { skip: (page - 1) * limit, take: limit, status });
  return {
    httpStatus: 200,
    ...honesty(),
    intents: rows.filter((row) => row.ownerUserId === actor && (status == null || row.status === status)),
    page,
    pages,
    total,
    limit,
  };
}

export async function listCelePayPayableIntents(
  payerUserId: string,
  repo: CelePayIntentRepository,
  input?: { page?: number | string | null }
): Promise<CelePayIntentList> {
  const actor = intentActorId(payerUserId);
  if (!actor) throw new Error("A signed-in payer is required.");
  const total = Math.max(0, await repo.countPayable(actor, "DRAFT"));
  const limit = CELEPAY_INTENT_PAGE_SIZE;
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  const requested =
    typeof input?.page === "string" && input.page.trim()
      ? clampPage(Number.parseInt(input.page, 10))
      : clampPage(typeof input?.page === "number" ? input.page : 1);
  const page = Math.min(requested, pages);
  const rows = await repo.listPayable(actor, { skip: (page - 1) * limit, take: limit, status: "DRAFT" });
  return {
    httpStatus: 200,
    ...honesty(),
    intents: rows.filter((row) => row.recipientUserId === actor && row.status === "DRAFT"),
    page,
    pages,
    total,
    limit,
  };
}

export async function cancelCelePayIntent(
  input: { ownerUserId: string; intentId: unknown },
  repo: CelePayIntentRepository
): Promise<CelePayIntentWrite> {
  const actor = intentActorId(input.ownerUserId);
  if (!actor) throw new Error("A signed-in owner is required.");

  const intentId = parseUserId(input.intentId);
  if (!intentId) return refused(404, "NOT_OWNED");

  const existing = ownedRecord(await repo.findOwned(actor, intentId), actor);
  if (!existing) return refused(404, "NOT_OWNED");

  if (existing.status === "CANCELLED") {
    return {
      httpStatus: 200,
      persisted: false,
      idempotentReplay: true,
      code: "CANCELLED",
      intent: existing,
      ...honesty(),
    };
  }

  const saved = await repo.markCancelled(existing.id);
  if (saved.ownerUserId !== actor || saved.status !== "CANCELLED") {
    throw new Error("Cancelling a draft did not keep the caller's row.");
  }

  return {
    httpStatus: 200,
    persisted: true,
    idempotentReplay: false,
    code: "CANCELLED",
    intent: saved,
    ...honesty(),
  };
}
