import { randomBytes } from "node:crypto";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { clampPage, parsePaginationInput } from "@/lib/pagination";
import { parsePaginationInput } from "@/lib/pagination";
import { sha256Hex } from "@/lib/crypto/sha256-hex";
import { resolveCeleYouPublicShare } from "@/lib/digital-business-card/access";
import { getCeleCardLifecyclePolicy } from "@/services/digital-business-card/lifecycle-policy.service";
import {
  nfcDeviceMayPause,
  nfcDeviceMayReplace,
  nfcDeviceMayReportLost,
  nfcDeviceMayResume,
  nfcDeviceMayRevoke,
  normalizeNfcDeviceStatus,
  pickCurrentNfcDevice,
  type NfcAdminDeviceAction,
  type NfcDeviceAction,
  type NfcTapOutcome,
} from "@/lib/digital-business-card/nfc-device";
import { celeYouNfcScanUrl, isReservedCeleYouShareToken } from "@/lib/digital-business-card/share-identity";
import { shouldCountCeleYouGuestStat } from "@/lib/celeyou-share/events";
import {
  ensureDefaultNfcDevice,
  getDigitalCardForUser,
  recordCeleCardLifecycleEvent,
} from "@/services/digital-business-card/digital-business-card.service";

function newNfcClaimSecretHash(): string {
  return sha256Hex(randomBytes(32).toString("base64url"));
}

export type NfcTapResolution =
  | { outcome: "open"; slug: string }
  | { outcome: "profile"; slug: string }
  | { outcome: Exclude<NfcTapOutcome, "open" | "profile"> };

function toOwnerDevice(
  device: {
    id: string;
    name: string;
    deviceType: string;
    status: string;
    publicToken: string;
    tapCount: number;
    lastTapAt: Date | null;
    createdAt: Date;
  },
  origin?: string
) {
  return {
    id: device.id,
    name: device.name,
    deviceType: device.deviceType,
    status: normalizeNfcDeviceStatus(device.status) ?? "DISABLED",
    publicToken: device.publicToken,
    nfcUrl: celeYouNfcScanUrl(device.publicToken, origin),
    tapCount: device.tapCount,
    lastTapAt: device.lastTapAt?.toISOString() ?? null,
    createdAt: device.createdAt.toISOString(),
  };
}

function deviceStatusFromPhysicalLifecycle(
  deviceStatus: string,
  physicalLifecycleStatus?: string | null,
  revokedAt?: Date | null
): string {
  const life = (physicalLifecycleStatus ?? "").toUpperCase();
  if (life === "REPLACED") return "REPLACED";
  if (life === "LOST" || life === "STOLEN") return "LOST";
  if (life === "SUSPENDED" || life === "DEFECTIVE" || life === "RETIRED") return "DISABLED";
  if (revokedAt) return "LOST";
  return deviceStatus;
}

/** One findUnique per request. Metadata and the tap page share this. Never keyed by hardware UID. */
const loadNfcDeviceByPublicToken = cache(async (publicToken: string) => {
  const device = await prisma.smartCardNfcDevice.findUnique({
    where: { publicToken },
    include: {
      card: true,
      physicalCard: { select: { id: true, lifecycleStatus: true, revokedAt: true } },
    },
  });
  if (device) return { kind: "device" as const, device, physicalCard: device.physicalCard };

  const physicalCard = await prisma.physicalCard.findUnique({
    where: { publicToken },
    include: { digitalCard: true },
  });
  if (physicalCard?.digitalCard) {
    return { kind: "physical" as const, device: null, physicalCard };
  }
  return null;
});

/** Read-only NFC lookup. Never records a tap. Used for OG unfurl & destination checks. */
export async function peekNfcDeviceCard(publicToken: string) {
  const loaded = await loadNfcDeviceByPublicToken(publicToken);
  if (!loaded) return null;
  if (loaded.kind === "device") return loaded.device.card ?? null;
  return loaded.physicalCard.digitalCard ?? null;
}

export async function resolveNfcDeviceTap(
  publicToken: string,
  input?: { viewerUserId?: string | null; userAgent?: string | null }
): Promise<NfcTapResolution> {
  const loaded = await loadNfcDeviceByPublicToken(publicToken);
  if (!loaded) return { outcome: "unknown" };

  const card = loaded.kind === "device" ? loaded.device.card : loaded.physicalCard.digitalCard;
  if (!card) return { outcome: "unknown" };

  const rawDeviceStatus = loaded.kind === "device" ? loaded.device.status : "ACTIVE";
  const effectiveStatus = deviceStatusFromPhysicalLifecycle(
    rawDeviceStatus,
    loaded.physicalCard?.lifecycleStatus,
    loaded.physicalCard?.revokedAt
  );

  const policy = await getCeleCardLifecyclePolicy();
  const share = resolveCeleYouPublicShare({
    card,
    channel: "nfc",
    nfc: { deviceStatus: effectiveStatus },
    policy,
  });
  const outcome = share.nfcOutcome ?? "unknown";

  if (outcome === "open") {
    const record = shouldCountCeleYouGuestStat({
      ownerUserId: card.userId,
      viewerUserId: input?.viewerUserId,
      userAgent: input?.userAgent,
    });
    if (record && loaded.kind === "device") {
      await prisma.smartCardNfcDevice.update({
        where: { id: loaded.device.id },
        data: { tapCount: { increment: 1 }, lastTapAt: new Date() },
      });
      await prisma.smartCardInteraction
        .create({
          data: {
            cardId: loaded.device.cardId,
            campaignId: loaded.device.campaignId,
            kind: "nfc_tap",
            meta: {
              deviceId: loaded.device.id,
              deviceType: loaded.device.deviceType,
              attribution: "nfc",
              outcome: "completed",
            },
          },
        })
        .catch(() => undefined);
    }
    return { outcome: "open", slug: card.slug };
  }

  if (outcome === "profile") {
    return { outcome: "profile", slug: card.slug };
  }

  return { outcome };
}

export const CELECARD_NFC_DEVICE_PAGE_SIZE = 20;

/** Page window for NFC cards on one CeleYou. An empty desk stays on page 1. */
export function nfcDeviceListWindow(page: number, limit: number, total: number) {
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const pages = count === 0 ? 1 : Math.ceil(count / limit);
  const current = Math.min(clampPage(page), pages);
  return { page: current, pages, skip: (current - 1) * limit, limit };
}

async function findCurrentNfcDevice(cardId: string) {
  const active = await prisma.smartCardNfcDevice.findFirst({
    where: { cardId, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
  });
  if (active) return active;
  const paused = await prisma.smartCardNfcDevice.findFirst({
    where: { cardId, status: "DISABLED" },
    orderBy: { createdAt: "desc" },
  });
  if (paused) return paused;
  return prisma.smartCardNfcDevice.findFirst({
    where: { cardId, status: "LOST" },
    orderBy: { createdAt: "desc" },
  });
}

export async function listNfcDevicesForCard(
  card: { id: string; displayName: string; nfcEnabled: boolean; slug: string; publicToken: string },
  origin?: string,
  input?: { page?: number | string | null; limit?: number | string | null }
) {
  await ensureDefaultNfcDevice(card);
  const requested = parsePaginationInput(input, { limit: CELECARD_NFC_DEVICE_PAGE_SIZE });
  const where = { cardId: card.id };
  const [total, current] = await Promise.all([
    prisma.smartCardNfcDevice.count({ where }),
    findCurrentNfcDevice(card.id),
  ]);
  const window = nfcDeviceListWindow(requested.page, requested.limit, total);
  const pageRows = await prisma.smartCardNfcDevice.findMany({
    where,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    skip: window.skip,
    take: window.limit,
  });
  return {
    card: {
      id: card.id,
      displayName: card.displayName,
      nfcEnabled: card.nfcEnabled,
      slug: card.slug,
    },
    devices: pageRows.map((device) => toOwnerDevice(device, origin)),
    activeDevice: current ? toOwnerDevice(current, origin) : null,
    deviceTotal: total,
    devicePage: window.page,
    devicePages: window.pages,
    deviceLimit: window.limit,
  };
}

export async function listNfcDevicesForUser(
  userId: string,
  cardId: string,
  origin?: string,
  input?: { page?: number | string | null; limit?: number | string | null }
) {
  const card = await getDigitalCardForUser(userId, cardId);
  if (!card) return null;
  return listNfcDevicesForCard(card, origin, input);
}

function lifecycleKindForNfcAction(action: NfcAdminDeviceAction) {
  if (action === "register") return "NfcRegistered" as const;
  if (action === "pause") return "NfcPaused" as const;
  if (action === "resume") return "NfcResumed" as const;
  if (action === "lost") return "NfcLost" as const;
  if (action === "replace") return "NfcReplaced" as const;
  return "NfcRevoked" as const;
}

export async function applyNfcDeviceMutation(
  card: { id: string; publicToken: string },
  input: { action: NfcAdminDeviceAction; deviceId?: string }
) {
  if (input.action === "register") {
    const existing = pickCurrentNfcDevice(
      await prisma.smartCardNfcDevice.findMany({ where: { cardId: card.id } })
    );
    const device = await ensureDefaultNfcDevice(card);
    if (!existing) {
      await recordCeleCardLifecycleEvent({
        cardId: card.id,
        kind: "NfcRegistered",
        meta: { deviceId: device.id },
      });
    }
    return { ok: true as const, action: input.action, deviceId: device.id, publicToken: device.publicToken };
  }

  const target =
    (input.deviceId
      ? await prisma.smartCardNfcDevice.findFirst({ where: { id: input.deviceId, cardId: card.id } })
      : await prisma.smartCardNfcDevice.findFirst({
          where: { cardId: card.id, status: { in: ["ACTIVE", "DISABLED", "LOST"] } },
          orderBy: { createdAt: "desc" },
        })) ?? null;
  if (!target) return { error: "NFC card not found" as const };

  const status = normalizeNfcDeviceStatus(target.status);
  if (!status) return { error: "NFC card not found" as const };

  if (input.action === "pause") {
    if (!nfcDeviceMayPause(status)) return { error: "This NFC card cannot be paused" as const };
    await prisma.smartCardNfcDevice.update({ where: { id: target.id }, data: { status: "DISABLED" } });
  } else if (input.action === "resume") {
    if (!nfcDeviceMayResume(status)) return { error: "This NFC card cannot be turned back on" as const };
    await prisma.smartCardNfcDevice.update({ where: { id: target.id }, data: { status: "ACTIVE" } });
  } else if (input.action === "lost" || input.action === "revoke") {
    if (input.action === "revoke" && !nfcDeviceMayRevoke(status)) {
      return { error: "This NFC card cannot be revoked" as const };
    }
    if (input.action === "lost" && !nfcDeviceMayReportLost(status)) {
      return { error: "This NFC card cannot be marked lost" as const };
    }
    await prisma.smartCardNfcDevice.update({ where: { id: target.id }, data: { status: "LOST" } });
  } else if (input.action === "replace") {
    if (!nfcDeviceMayReplace(status)) return { error: "This NFC card cannot be replaced" as const };
    await prisma.$transaction(async (tx) => {
      await tx.smartCardNfcDevice.update({ where: { id: target.id }, data: { status: "REPLACED" } });
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const created = await tx.smartCardNfcDevice.create({
          data: {
            cardId: card.id,
            name: target.name || "CeleYou card",
            deviceType: target.deviceType || "card",
            claimSecretHash: newNfcClaimSecretHash(),
          },
        });
        if (created.publicToken !== card.publicToken && !isReservedCeleYouShareToken(created.publicToken)) {
          return;
        }
        await tx.smartCardNfcDevice.delete({ where: { id: created.id } });
      }
      throw new Error("Could not allocate a unique NFC tap token");
    });
  }

  await recordCeleCardLifecycleEvent({
    cardId: card.id,
    kind: lifecycleKindForNfcAction(input.action),
    meta: { deviceId: target.id, previousStatus: status },
  });
  return { ok: true as const, action: input.action, deviceId: target.id };
}

export async function mutateNfcDeviceForUser(
  userId: string,
  cardId: string,
  input: { action: NfcDeviceAction; deviceId?: string },
  origin?: string
) {
  const card = await getDigitalCardForUser(userId, cardId);
  if (!card) return null;
  const result = await applyNfcDeviceMutation(card, input);
  if ("error" in result && result.error) return result;
  return listNfcDevicesForCard(card, origin);
}
