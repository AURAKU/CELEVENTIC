import { prisma } from "@/lib/prisma";
import { SMARTCARD_PAYMENT_KIND, getSmartCardPlan } from "@/lib/digital-business-card/plans";
import { ownerMayRenewSubscription } from "@/lib/digital-business-card/billing-rules";
import { pickAccountPaidEntitlement, resolveCeleCardLifecycle } from "@/lib/digital-business-card/lifecycle";
import { isDigitalCardLive } from "@/services/digital-business-card/digital-business-card.service";
import { getCeleCardLifecyclePolicy } from "@/services/digital-business-card/lifecycle-policy.service";
import { clampPage, parsePaginationInput } from "@/lib/pagination";
import { CELEYOU_OWNED_CARD_PAGE_SIZE, resolveOwnedCardListPage } from "@/lib/digital-business-card/card-list-page";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asAmount(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "toNumber" in value) {
    return (value as { toNumber: () => number }).toNumber();
  }
  return Number(value ?? 0);
}

export function isCeleYouAdvertisingMeta(
  metadata: unknown,
  cardId?: string,
  planId?: string
): metadata is Record<string, unknown> {
  const meta = asRecord(metadata);
  if (!meta || meta.kind !== SMARTCARD_PAYMENT_KIND) return false;
  if (cardId && meta.cardId !== cardId) return false;
  if (planId && meta.planId !== planId) return false;
  return true;
}

export function serializeCeleYouPayment(payment: {
  id: string;
  reference: string;
  status: string;
  amount: unknown;
  currency: string;
  createdAt: Date;
  metadata: unknown;
}) {
  const meta = asRecord(payment.metadata);
  const planId = typeof meta?.planId === "string" ? meta.planId : null;
  const plan = getSmartCardPlan(planId);
  return {
    id: payment.id,
    reference: payment.reference,
    status: payment.status,
    amount: asAmount(payment.amount),
    currency: payment.currency,
    createdAt: payment.createdAt.toISOString(),
    planId,
    planLabel: plan?.label ?? planId,
    cardId: typeof meta?.cardId === "string" ? meta.cardId : null,
    idempotent: Boolean(meta?.kind === SMARTCARD_PAYMENT_KIND),
  };
}

export async function findOpenCeleYouCheckout(userId: string, cardId: string, planId: string) {
  const rows = await prisma.payment.findMany({
    where: { userId, purpose: "ADVERTISING", status: "PENDING" },
    orderBy: { createdAt: "desc" },
    take: 25,
  });
  const found = rows.find((row) => isCeleYouAdvertisingMeta(row.metadata, cardId, planId)) ?? null;
  if (!found) return null;
  if (found.idempotencyKey) return found;
  return prisma.payment.update({
    where: { id: found.id },
    data: { idempotencyKey: `smartcard-open-${found.id}` },
  });
}

/** Page window for CeleYou charges. An empty history stays on page 1. */
export function celeYouPaymentListWindow(page: number, limit: number, total: number) {
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const pages = count === 0 ? 1 : Math.ceil(count / limit);
  const current = Math.min(page, pages);
  return { page: current, pages, skip: (current - 1) * limit, limit };
}

function celeYouAdvertisingWhere(userId: string, cardId?: string) {
  const kind = { metadata: { path: "$.kind", equals: SMARTCARD_PAYMENT_KIND } };
  return {
    userId,
    purpose: "ADVERTISING" as const,
    AND: cardId ? [kind, { metadata: { path: "$.cardId", equals: cardId } }] : [kind],
  };
}

async function pageCeleYouAdvertisingPayments(input: {
  userId: string;
  cardId?: string;
  page?: number | string | null;
  limit?: number | string | null;
}) {
  const requested = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: 20 }
  );
  const where = celeYouAdvertisingWhere(input.userId, input.cardId);
  const total = await prisma.payment.count({ where });
  const window = celeYouPaymentListWindow(requested.page, requested.limit, total);
  const rows = await prisma.payment.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: window.skip,
    take: window.limit,
  });
  return {
    items: rows
      .filter((row) => isCeleYouAdvertisingMeta(row.metadata, input.cardId))
      .map(serializeCeleYouPayment),
    total,
    page: window.page,
    limit: window.limit,
    pages: window.pages,
  };
}

export async function listCeleYouPaymentsForCard(input: {
  cardId: string;
  userId: string;
  page?: number | string | null;
  limit?: number | string | null;
}) {
  return pageCeleYouAdvertisingPayments(input);
}

const billingCardSelect = {
  id: true,
  slug: true,
  displayName: true,
  themeId: true,
  isPublished: true,
  subscriptionStatus: true,
  subscriptionExpiresAt: true,
  adminSuspendedAt: true,
  adminDeactivatedAt: true,
  deletedAt: true,
  lastActivatedAt: true,
  lastCourtesyAt: true,
} as const;

export async function getSmartCardBilling(
  userId: string,
  paging?: { page?: number | string | null; limit?: number | string | null; cardPage?: number | string | null }
) {
  const retainedWhere = { userId, deletedAt: null };
  const [cardTotal, payments, latestDated, openEnded] = await Promise.all([
    prisma.digitalBusinessCard.count({ where: retainedWhere }),
    pageCeleYouAdvertisingPayments({ userId, page: paging?.page, limit: paging?.limit }),
    prisma.digitalBusinessCard.findFirst({
      where: { ...retainedWhere, subscriptionExpiresAt: { not: null } },
      orderBy: { subscriptionExpiresAt: "desc" },
      select: billingCardSelect,
    }),
    prisma.digitalBusinessCard.findFirst({
      where: { ...retainedWhere, subscriptionExpiresAt: null, subscriptionStatus: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      select: billingCardSelect,
    }),
  ]);
  const cardWindow = resolveOwnedCardListPage({
    requestedPage:
      typeof paging?.cardPage === "string" && paging.cardPage.trim()
        ? clampPage(Number.parseInt(paging.cardPage, 10))
        : paging?.cardPage,
    total: cardTotal,
  });
  const cards = await prisma.digitalBusinessCard.findMany({
    where: retainedWhere,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    skip: cardWindow.skip,
    take: cardWindow.limit,
    select: billingCardSelect,
  });

  const policy = await getCeleCardLifecyclePolicy();
  const now = new Date();
  const entitlementCards = [latestDated, openEnded].filter(
    (card, index, list): card is NonNullable<typeof card> =>
      card != null && list.findIndex((item) => item?.id === card.id) === index
  );
  const canRenew = ownerMayRenewSubscription(pickAccountPaidEntitlement(entitlementCards, now, policy), now);
  return {
    cards: cards.map((card) => ({
      id: card.id,
      slug: card.slug,
      displayName: card.displayName,
      themeId: card.themeId,
      subscriptionStatus: card.subscriptionStatus,
      subscriptionExpiresAt: card.subscriptionExpiresAt?.toISOString() ?? null,
      isLive: isDigitalCardLive(card, now, policy),
      lifecycleState: resolveCeleCardLifecycle(card, now, policy),
      canRenew,
      hoursLeft: card.subscriptionExpiresAt
        ? (card.subscriptionExpiresAt.getTime() - Date.now()) / 3_600_000
        : null,
    })),
    payments: payments.items,
    paymentTotal: payments.total,
    paymentPage: payments.page,
    paymentPages: payments.pages,
    paymentLimit: payments.limit,
    cardPage: cardWindow.page,
    cardPages: cardWindow.pages,
    cardTotal,
    cardLimit: CELEYOU_OWNED_CARD_PAGE_SIZE,
  };
}
