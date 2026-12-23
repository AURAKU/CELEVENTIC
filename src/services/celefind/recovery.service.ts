/**
 * Owner mark for a standard passive card.
 * A missing mark records that the signed-in owner reported their own card
 * missing. Recovered clears that mark. Nothing here stores or invents a location.
 */

import { standardCardRecoveryFacts } from "@/lib/ecosystem/celefind";
import { clampPage } from "@/lib/pagination";

export const CELEFIND_RECOVERY_STATUSES = ["MISSING", "RECOVERED"] as const;
/** Owned recovery cards shown at once. Marks are loaded only for that page. */
export const CELEFIND_RECOVERY_PAGE_SIZE = 20;
export type CeleFindRecoveryStatus = (typeof CELEFIND_RECOVERY_STATUSES)[number];

export type OwnedCardRecord = {
  id: string;
  ownerUserId: string;
  displayName: string;
};

export type CeleFindRecoveryMarkRecord = {
  id: string;
  ownerUserId: string;
  cardId: string;
  status: CeleFindRecoveryStatus;
  createdAt: string;
  updatedAt: string;
};

export interface CeleFindRecoveryRepository {
  listOwnedCards(ownerUserId: string, query: { skip: number; take: number }): Promise<OwnedCardRecord[]>;
  countOwnedCards(ownerUserId: string): Promise<number>;
  findOwnedCard(ownerUserId: string, cardId: string): Promise<OwnedCardRecord | null>;
  findMark(ownerUserId: string, cardId: string): Promise<CeleFindRecoveryMarkRecord | null>;
  listMarks(ownerUserId: string, cardIds: string[]): Promise<CeleFindRecoveryMarkRecord[]>;
  saveMark(
    input: Omit<CeleFindRecoveryMarkRecord, "id"> & { id?: string }
  ): Promise<CeleFindRecoveryMarkRecord>;
}

export type CeleFindRecoveryCardView = {
  cardId: string;
  displayName: string;
  missing: boolean;
  mark: null | {
    status: CeleFindRecoveryStatus;
    createdAt: string;
    updatedAt: string;
  };
};

export type CeleFindRecoveryList = {
  httpStatus: 200;
  liveTracking: false;
  locationStored: false;
  capabilities: ReturnType<typeof standardCardRecoveryFacts>;
  cards: CeleFindRecoveryCardView[];
  page: number;
  pages: number;
  total: number;
  limit: number;
};

export type CeleFindRecoveryWrite =
  | {
      httpStatus: 200;
      persisted: boolean;
      idempotentReplay: boolean;
      code: "MISSING" | "RECOVERED";
      mark: CeleFindRecoveryMarkRecord;
      liveTracking: false;
      locationStored: false;
    }
  | {
      httpStatus: 400 | 404 | 409;
      persisted: false;
      idempotentReplay: false;
      code: "INVALID_CARD" | "INVALID_STATUS" | "NOT_OWNED" | "NOT_MISSING";
      mark: null;
      liveTracking: false;
      locationStored: false;
    };

const LOCATION_KEY = /^(lat|lng|latitude|longitude|gps|ble|location|lastseen|coordinates|accuracy|altitude|position)$|latitude|longitude|gps|location|lastseen|coordinate/;

/** True when a request body tries to send a position. Those fields are never stored. */
export function recoveryRequestHasLocation(body: unknown): boolean {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  for (const key of Object.keys(body)) {
    const normalized = key.toLowerCase().replace(/[_-]/g, "");
    if (LOCATION_KEY.test(normalized)) return true;
  }
  return false;
}

/** Signed-in user id only. Anonymous and blank callers are refused. */
export function recoveryActorId(sessionUserId: string | null | undefined): string | null {
  if (typeof sessionUserId !== "string") return null;
  const id = sessionUserId.trim();
  return id.length > 0 ? id : null;
}

function isStatus(value: unknown): value is CeleFindRecoveryStatus {
  return value === "MISSING" || value === "RECOVERED";
}

function honesty() {
  return { liveTracking: false as const, locationStored: false as const };
}

function viewOf(card: OwnedCardRecord, mark: CeleFindRecoveryMarkRecord | null): CeleFindRecoveryCardView {
  return {
    cardId: card.id,
    displayName: card.displayName,
    missing: mark?.status === "MISSING",
    mark: mark
      ? { status: mark.status, createdAt: mark.createdAt, updatedAt: mark.updatedAt }
      : null,
  };
}

export async function listCeleFindRecovery(
  ownerUserId: string,
  repo: CeleFindRecoveryRepository,
  input?: { page?: number | string | null }
): Promise<CeleFindRecoveryList> {
  const actor = recoveryActorId(ownerUserId);
  if (!actor) throw new Error("A signed-in owner is required.");
  const total = Math.max(0, await repo.countOwnedCards(actor));
  const limit = CELEFIND_RECOVERY_PAGE_SIZE;
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  const requested =
    typeof input?.page === "string" && input.page.trim()
      ? clampPage(Number.parseInt(input.page, 10))
      : clampPage(typeof input?.page === "number" ? input.page : 1);
  const page = Math.min(requested, pages);
  const cards = (await repo.listOwnedCards(actor, { skip: (page - 1) * limit, take: limit })).filter(
    (card) => card.ownerUserId === actor
  );
  const marks = await repo.listMarks(actor, cards.map((card) => card.id));
  const byCard = new Map(marks.filter((mark) => mark.ownerUserId === actor).map((mark) => [mark.cardId, mark]));
  return {
    httpStatus: 200,
    ...honesty(),
    capabilities: standardCardRecoveryFacts(),
    cards: cards.map((card) => viewOf(card, byCard.get(card.id) ?? null)),
    page,
    pages,
    total,
    limit,
  };
}

export async function setCeleFindRecoveryMark(
  input: { ownerUserId: string; cardId: unknown; status: unknown },
  repo: CeleFindRecoveryRepository,
  now: () => Date = () => new Date()
): Promise<CeleFindRecoveryWrite> {
  const actor = recoveryActorId(input.ownerUserId);
  if (!actor) throw new Error("A signed-in owner is required.");

  if (!isStatus(input.status)) {
    return { httpStatus: 400, persisted: false, idempotentReplay: false, code: "INVALID_STATUS", mark: null, ...honesty() };
  }

  const cardId = typeof input.cardId === "string" ? input.cardId.trim() : "";
  if (cardId.length < 8 || cardId.length > 80) {
    return { httpStatus: 400, persisted: false, idempotentReplay: false, code: "INVALID_CARD", mark: null, ...honesty() };
  }

  const card = await repo.findOwnedCard(actor, cardId);
  if (!card || card.ownerUserId !== actor) {
    return { httpStatus: 404, persisted: false, idempotentReplay: false, code: "NOT_OWNED", mark: null, ...honesty() };
  }

  const existing = await repo.findMark(actor, card.id);
  if (existing?.status === input.status) {
    return {
      httpStatus: 200,
      persisted: false,
      idempotentReplay: true,
      code: input.status,
      mark: existing,
      ...honesty(),
    };
  }
  if (input.status === "RECOVERED" && existing?.status !== "MISSING") {
    return { httpStatus: 409, persisted: false, idempotentReplay: false, code: "NOT_MISSING", mark: null, ...honesty() };
  }

  const stamp = now().toISOString();
  const saved = await repo.saveMark({
    id: existing?.id,
    ownerUserId: actor,
    cardId: card.id,
    status: input.status,
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
  });
  return {
    httpStatus: 200,
    persisted: true,
    idempotentReplay: false,
    code: input.status,
    mark: saved,
    ...honesty(),
  };
}
