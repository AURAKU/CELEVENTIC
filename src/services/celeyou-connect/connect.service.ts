import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { listWindow, parsePaginationInput, PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { celeYouProductionOrigin, getAppUrlFromEnv } from "@/lib/app-url";
import {
  getCeleYouConnectFlags,
  isCeleYouConnectFlagOn,
} from "@/lib/celeyou-connect/flags";
import { celeYouConnectSearchText, celeYouExchangePairKey } from "@/lib/celeyou-connect/pair";
import { celeYouPublicShareSnapshot, type CeleYouShareSnapshot } from "@/lib/celeyou-connect/snapshots";
import { buildGuestReach } from "@/lib/digital-business-card/privacy";
import { isCeleCardPubliclyReachable } from "@/lib/digital-business-card/access";
import { toPublicPayload } from "@/services/digital-business-card/digital-business-card.service";
import { getCeleCardLifecyclePolicy } from "@/services/digital-business-card/lifecycle-policy.service";
import { scheduleCeleYouConnectSideEffects } from "@/services/celeyou-connect/delivery.service";
import { deliverConnectBackToCeleMe } from "@/services/celeme/connect-back-delivery.service";

function shareOrigin(): string {
  return celeYouProductionOrigin(getAppUrlFromEnv());
}

async function snapshotForCard(card: Parameters<typeof toPublicPayload>[0]): Promise<CeleYouShareSnapshot> {
  const policy = await getCeleCardLifecyclePolicy();
  const payload = toPublicPayload(card, policy);
  const guest = buildGuestReach(card);
  payload.guestReach = guest.guestReach;
  payload.socials = guest.socials;
  payload.email = guest.email;
  payload.phone = guest.phone;
  payload.website = guest.website;
  return celeYouPublicShareSnapshot(payload, shareOrigin());
}

async function recordEvent(input: {
  connectionId: string;
  cardId: string;
  kind: string;
  actorUserId?: string | null;
  meta?: Record<string, unknown>;
}) {
  await prisma.celeYouConnectEvent
    .create({
      data: {
        connectionId: input.connectionId,
        cardId: input.cardId,
        kind: input.kind,
        actorUserId: input.actorUserId || null,
        meta: (input.meta ?? {}) as Prisma.InputJsonValue,
      },
    })
    .catch(() => undefined);
}

export async function finalizeGuestConnectBack(input: {
  connectionId: string;
  cardId: string;
  ownerUserId: string;
  ownerDisplayName: string;
  ownerEmail?: string | null;
  visitorName: string;
  visitorEmail?: string | null;
  visitorPhone?: string | null;
  visitorCompany?: string | null;
  visitorTitle?: string | null;
  note?: string | null;
  visitorUserId?: string | null;
  followupConsent: boolean;
  source?: string;
}) {
  const flags = await getCeleYouConnectFlags();
  if (input.followupConsent) {
    await prisma.smartCardConnection.update({
      where: { id: input.connectionId },
      data: { followupConsentAt: new Date() },
    });
  }
  await recordEvent({
    connectionId: input.connectionId,
    cardId: input.cardId,
    kind: "CONNECTION_CREATED",
    meta: { source: input.source || "connect_back" },
  });
  await deliverConnectBackToCeleMe({
    connectionId: input.connectionId,
    ownerUserId: input.ownerUserId,
    visitorName: input.visitorName,
    visitorEmail: input.visitorEmail,
    visitorPhone: input.visitorPhone,
    visitorCompany: input.visitorCompany,
    visitorTitle: input.visitorTitle,
    note: input.note,
    visitorUserId: input.visitorUserId,
  }).catch(() => undefined);
  await scheduleCeleYouConnectSideEffects({
    flags,
    kind: "connect_back",
    connectionId: input.connectionId,
    cardId: input.cardId,
    ownerUserId: input.ownerUserId,
    ownerDisplayName: input.ownerDisplayName,
    ownerEmail: input.ownerEmail,
    visitorName: input.visitorName,
    visitorEmail: input.visitorEmail,
    followupConsent: input.followupConsent,
  });
}

export async function previewCeleYouExchange(input: {
  visitorUserId: string;
  hostSlug: string;
  visitorCardId?: string | null;
  page?: number | string | null;
}) {
  const flags = await getCeleYouConnectFlags();
  if (!isCeleYouConnectFlagOn(flags, "connect_two_way_exchange")) {
    return { error: "Exchange Cards is not available.", status: 404 as const };
  }
  const policy = await getCeleCardLifecyclePolicy();
  const host = await prisma.digitalBusinessCard.findFirst({
    where: { slug: input.hostSlug, deletedAt: null },
  });
  if (!host || !isCeleCardPubliclyReachable(host, policy)) {
    return { error: "Card unavailable", status: 404 as const };
  }
  if (host.userId === input.visitorUserId) {
    return { error: "You cannot connect with your own CeleYou.", status: 400 as const };
  }
  const owner = await prisma.user.findUnique({
    where: { id: host.userId },
    select: { id: true, status: true },
  });
  if (!owner || owner.status === "SUSPENDED") {
    return { error: "Card unavailable", status: 404 as const };
  }
  const visitor = await prisma.user.findUnique({
    where: { id: input.visitorUserId },
    select: { id: true, status: true, name: true },
  });
  if (!visitor || visitor.status === "SUSPENDED") {
    return { error: "Your account cannot exchange cards right now.", status: 403 as const };
  }
  const visitorCard = await pickVisitorCard(input.visitorUserId, input.visitorCardId, policy);
  if (!visitorCard) {
    return { error: "Publish a CeleYou first, then exchange cards.", status: 400 as const };
  }
  const pairKey = celeYouExchangePairKey(host.id, input.visitorUserId);
  const existing = await prisma.smartCardConnection.findUnique({ where: { pairKey } });
  const you = await snapshotForCard(visitorCard);
  const them = await snapshotForCard(host);
  const listed = await listExchangeableVisitorCards(input.visitorUserId, policy, { page: input.page });
  const eligible = listed.items;
  return {
    status: 200 as const,
    canExchange: true,
    alreadyConnected: Boolean(existing),
    host: {
      displayName: them.displayName,
      title: them.title,
      company: them.company,
      profileUrl: them.profileUrl,
    },
    you,
    them,
    visitorCardId: visitorCard.id,
    cards: eligible,
    cardPage: listed.page,
    cardPages: listed.pages,
    cardTotal: listed.total,
    cardLimit: listed.limit,
    pairKey,
  };
}

/** Shareable CeleYou cards shown at once in Exchange Cards. */
export const CELEYOU_EXCHANGE_CARD_PAGE_SIZE = PUBLIC_GRID_LIMIT;

/** Page window for Exchange Cards. An empty roster stays on page 1. */
export function exchangeCardListWindow(page: number, limit: number, total: number) {
  return listWindow(page, limit, total);
}

const exchangeRosterSelect = {
  id: true,
  isPublished: true,
  subscriptionStatus: true,
  subscriptionExpiresAt: true,
  adminSuspendedAt: true,
  adminDeactivatedAt: true,
  deletedAt: true,
  lastActivatedAt: true,
  lastCourtesyAt: true,
} as const;

type ExchangePolicy = Awaited<ReturnType<typeof getCeleCardLifecyclePolicy>>;

async function exchangeRoster(userId: string, policy: ExchangePolicy) {
  const rows = await prisma.digitalBusinessCard.findMany({
    where: { userId, deletedAt: null, adminSuspendedAt: null },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    select: exchangeRosterSelect,
  });
  return rows.filter((card) => isCeleCardPubliclyReachable(card, policy));
}

async function pickVisitorCard(
  userId: string,
  requestedId: string | null | undefined,
  policy: ExchangePolicy
) {
  const requested = requestedId?.trim() || "";
  if (requested) {
    const card = await prisma.digitalBusinessCard.findFirst({
      where: { id: requested, userId, deletedAt: null, adminSuspendedAt: null },
    });
    return card && isCeleCardPubliclyReachable(card, policy) ? card : null;
  }
  const first = (await exchangeRoster(userId, policy))[0];
  if (!first) return null;
  return prisma.digitalBusinessCard.findFirst({
    where: { id: first.id, userId, deletedAt: null },
  });
}

async function listExchangeableVisitorCards(
  userId: string,
  policy: ExchangePolicy,
  input?: { page?: number | string | null }
) {
  const requested = parsePaginationInput(
    { page: input?.page },
    { limit: CELEYOU_EXCHANGE_CARD_PAGE_SIZE }
  );
  const reachable = await exchangeRoster(userId, policy);
  const total = reachable.length;
  const window = exchangeCardListWindow(requested.page, CELEYOU_EXCHANGE_CARD_PAGE_SIZE, total);
  const pageIds = reachable.slice(window.skip, window.skip + window.limit).map((card) => card.id);
  const rows = pageIds.length
    ? await prisma.digitalBusinessCard.findMany({
        where: { id: { in: pageIds }, userId, deletedAt: null },
        select: { id: true, displayName: true, title: true, company: true },
        take: window.limit,
      })
    : [];
  const rank = new Map(pageIds.map((id, index) => [id, index]));
  rows.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  return {
    items: rows.map((card) => ({
      id: card.id,
      displayName: card.displayName,
      title: card.title,
      company: card.company,
    })),
    page: window.page,
    pages: window.pages,
    total,
    limit: window.limit,
  };
}

export async function confirmCeleYouExchange(input: {
  visitorUserId: string;
  hostSlug: string;
  visitorCardId?: string | null;
  confirm: boolean;
}) {
  if (!input.confirm) {
    return { error: "Confirm the exchange to share your CeleYou details.", status: 400 as const };
  }
  const preview = await previewCeleYouExchange(input);
  if ("error" in preview) return preview;
  if (preview.alreadyConnected) {
    const existing = await prisma.smartCardConnection.findUnique({
      where: { pairKey: preview.pairKey },
    });
    return {
      status: 200 as const,
      duplicate: true as const,
      connectionId: existing?.id ?? null,
      hostName: preview.host.displayName,
    };
  }

  const policy = await getCeleCardLifecyclePolicy();
  const host = await prisma.digitalBusinessCard.findFirst({
    where: { slug: input.hostSlug, deletedAt: null },
  });
  const visitorCard = await pickVisitorCard(input.visitorUserId, preview.visitorCardId, policy);
  if (!host || !visitorCard) {
    return { error: "Card unavailable", status: 404 as const };
  }

  const pairKey = preview.pairKey;
  const reciprocalKey = celeYouExchangePairKey(visitorCard.id, host.userId);
  const now = new Date();
  const searchHost = celeYouConnectSearchText({
    visitorName: preview.you.displayName,
    visitorEmail: preview.you.email,
    visitorPhone: preview.you.phone,
    visitorCompany: preview.you.company,
    visitorTitle: preview.you.title,
  });
  const searchVisitor = celeYouConnectSearchText({
    visitorName: preview.them.displayName,
    visitorEmail: preview.them.email,
    visitorPhone: preview.them.phone,
    visitorCompany: preview.them.company,
    visitorTitle: preview.them.title,
  });

  let result: { id: string };
  try {
  result = await prisma.$transaction(async (tx) => {
    const hostRow = await tx.smartCardConnection.upsert({
      where: { pairKey },
      create: {
        cardId: host.id,
        visitorName: preview.you.displayName,
        visitorEmail: preview.you.email,
        visitorPhone: preview.you.phone,
        visitorCompany: preview.you.company,
        visitorTitle: preview.you.title,
        source: "exchange",
        formMode: "Exchange",
        status: "NEW",
        consentAt: now,
        followupConsentAt: now,
        visitorUserId: input.visitorUserId,
        visitorCardId: visitorCard.id,
        pairKey,
        ownerShareSnapshot: preview.them as Prisma.InputJsonValue,
        visitorShareSnapshot: preview.you as Prisma.InputJsonValue,
        searchText: searchHost,
      },
      update: {},
    });
    await tx.smartCardConnection.upsert({
      where: { pairKey: reciprocalKey },
      create: {
        cardId: visitorCard.id,
        visitorName: preview.them.displayName,
        visitorEmail: preview.them.email,
        visitorPhone: preview.them.phone,
        visitorCompany: preview.them.company,
        visitorTitle: preview.them.title,
        source: "exchange",
        formMode: "Exchange",
        status: "NEW",
        consentAt: now,
        followupConsentAt: now,
        visitorUserId: host.userId,
        visitorCardId: host.id,
        pairKey: reciprocalKey,
        ownerShareSnapshot: preview.you as Prisma.InputJsonValue,
        visitorShareSnapshot: preview.them as Prisma.InputJsonValue,
        searchText: searchVisitor,
      },
      update: {},
    });
    return hostRow;
  });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.smartCardConnection.findUnique({ where: { pairKey } });
      return {
        status: 200 as const,
        duplicate: true as const,
        connectionId: existing?.id ?? null,
        hostName: preview.host.displayName,
      };
    }
    throw error;
  }

  await recordEvent({
    connectionId: result.id,
    cardId: host.id,
    kind: "CARD_EXCHANGED",
    actorUserId: input.visitorUserId,
  });
  const visitorRow = await prisma.smartCardConnection.findUnique({
    where: { pairKey: reciprocalKey },
    select: { id: true },
  });
  if (visitorRow) {
    await recordEvent({
      connectionId: visitorRow.id,
      cardId: visitorCard.id,
      kind: "CARD_EXCHANGED",
      actorUserId: input.visitorUserId,
    });
  }

  const flags = await getCeleYouConnectFlags();
  const owner = await prisma.user.findUnique({
    where: { id: host.userId },
    select: { email: true, name: true },
  });
  await scheduleCeleYouConnectSideEffects({
    flags,
    kind: "exchange",
    connectionId: result.id,
    cardId: host.id,
    ownerUserId: host.userId,
    ownerDisplayName: host.displayName,
    ownerEmail: owner?.email,
    visitorName: preview.you.displayName,
    visitorEmail: preview.you.email,
    followupConsent: true,
    visitorUserId: input.visitorUserId,
  });

  return {
    status: 200 as const,
    duplicate: false as const,
    connectionId: result.id,
    hostName: preview.host.displayName,
  };
}
