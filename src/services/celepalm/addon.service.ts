import { prisma } from "@/lib/prisma";
import {
  CELEPALM_ADDON,
  CELEPALM_ADDON_KIND,
  celePalmAddonExpiresAt,
  isCelePalmAddonActive,
} from "@/lib/celepalm/addon";
import { digitalCardPublicUrl } from "@/lib/digital-business-card/types";
import { smartCardShortUrl } from "@/lib/digital-business-card/product";
import { getAppUrlFromEnv } from "@/lib/app-url";

export type CelePalmCardStatus = {
  cardId: string;
  displayName: string;
  slug: string;
  publicToken: string;
  isPublished: boolean;
  publicUrl: string;
  shortUrl: string;
  addonActive: boolean;
  addonExpiresAt: string | null;
  grantId: string | null;
};

export async function listCelePalmCardStatus(userId: string): Promise<CelePalmCardStatus[]> {
  const origin = getAppUrlFromEnv();
  const cards = await prisma.digitalBusinessCard.findMany({
    where: { userId, deletedAt: null },
    orderBy: { updatedAt: "desc" },
    take: 40,
    select: {
      id: true,
      displayName: true,
      slug: true,
      publicToken: true,
      isPublished: true,
      entitlementGrants: {
        where: { kind: CELEPALM_ADDON_KIND },
        orderBy: { expiresAt: "desc" },
        take: 1,
        select: { id: true, expiresAt: true },
      },
    },
  });

  return cards.map((card) => {
    const grant = card.entitlementGrants[0] ?? null;
    const expiresAt = grant?.expiresAt ?? null;
    return {
      cardId: card.id,
      displayName: card.displayName,
      slug: card.slug,
      publicToken: card.publicToken,
      isPublished: card.isPublished,
      publicUrl: digitalCardPublicUrl(card.slug, origin),
      shortUrl: smartCardShortUrl(card.publicToken, origin),
      addonActive: isCelePalmAddonActive(expiresAt),
      addonExpiresAt: expiresAt?.toISOString() ?? null,
      grantId: grant?.id ?? null,
    };
  });
}

export async function getActiveCelePalmGrant(cardId: string, now = new Date()) {
  const grant = await prisma.smartCardEntitlementGrant.findFirst({
    where: {
      cardId,
      kind: CELEPALM_ADDON_KIND,
      expiresAt: { gt: now },
    },
    orderBy: { expiresAt: "desc" },
  });
  return grant;
}

/** Admin / complimentary activation. Does not write biometric material. */
export async function activateCelePalmAddon(input: {
  cardId: string;
  grantedByUserId: string;
  reason: string;
  months?: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const months = input.months ?? CELEPALM_ADDON.termMonths;
  const existing = await getActiveCelePalmGrant(input.cardId, now);
  const startsAt = existing && existing.expiresAt > now ? existing.expiresAt : now;
  const expiresAt = celePalmAddonExpiresAt(startsAt, months);

  return prisma.smartCardEntitlementGrant.create({
    data: {
      cardId: input.cardId,
      kind: CELEPALM_ADDON_KIND,
      planId: CELEPALM_ADDON.id,
      months,
      startsAt: now,
      expiresAt,
      reason: input.reason,
      grantedByUserId: input.grantedByUserId,
    },
  });
}

/** Resolve which CeleYou public URL a successful palm match would open. */
export async function resolveCelePalmRevealUrl(cardId: string): Promise<string | null> {
  const card = await prisma.digitalBusinessCard.findFirst({
    where: { id: cardId, deletedAt: null },
    select: { slug: true, publicToken: true, isPublished: true },
  });
  if (!card) return null;
  const origin = getAppUrlFromEnv();
  // Prefer stable short token path (same family as QR).
  return smartCardShortUrl(card.publicToken, origin);
}
