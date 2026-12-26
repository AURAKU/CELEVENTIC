/**
 * CelePalm software lifecycle.
 * Stores device and credential references only. Never stores palm images or templates.
 * Genuine matching stays behind the unconfigured matcher.
 */

import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { getCelePalmProvider } from "@/lib/celepalm/provider";
import {
  getCelePalmCameraCredentialStore,
  revokeAllCameraCredentialsForUser,
} from "@/lib/celepalm/camera-credential-store";

const CHALLENGE_TTL_MS = 2 * 60 * 1000;

async function recordEvent(userId: string, kind: string, detail: string, deviceId?: string) {
  await prisma.celePalmSecurityEvent.create({
    data: { userId, deviceId, kind, detail },
  });
}

export async function registerCelePalmDevice(input: {
  ownerUserId: string;
  label: string;
  hardwareClass: string;
  publicKeyRef: string;
}) {
  if (!findActiveConsent(getCelePalmConsentStore(), input.ownerUserId)) {
    throw new Error("Consent is required before device registration.");
  }
  if (!input.publicKeyRef.trim() || input.publicKeyRef.length > 200) {
    throw new Error("A device public-key reference is required.");
  }
  const device = await prisma.celePalmDevice.create({
    data: {
      ownerUserId: input.ownerUserId,
      label: input.label.trim().slice(0, 80) || "CelePalm device",
      hardwareClass: input.hardwareClass.trim().slice(0, 80) || "unspecified",
      publicKeyRef: input.publicKeyRef.trim(),
      status: "REGISTERED",
    },
  });
  await recordEvent(input.ownerUserId, "DEVICE_REGISTERED", device.id, device.id);
  return device;
}

export async function activateCelePalmDevice(ownerUserId: string, deviceId: string) {
  const device = await prisma.celePalmDevice.findFirst({ where: { id: deviceId, ownerUserId } });
  if (!device || device.status === "REVOKED") throw new Error("Device not found");
  const updated = await prisma.celePalmDevice.update({
    where: { id: deviceId },
    data: { status: "ACTIVE", lastSeenAt: new Date() },
  });
  await recordEvent(ownerUserId, "DEVICE_ACTIVATED", deviceId, deviceId);
  return updated;
}

export async function revokeCelePalmDevice(ownerUserId: string, deviceId: string) {
  const device = await prisma.celePalmDevice.findFirst({ where: { id: deviceId, ownerUserId } });
  if (!device) throw new Error("Device not found");
  const updated = await prisma.celePalmDevice.update({
    where: { id: deviceId },
    data: { status: "REVOKED", revokedAt: new Date() },
  });
  const enrollments = await prisma.celePalmEnrollment.findMany({
    where: { userId: ownerUserId, deviceId },
    select: { id: true },
  });
  if (enrollments.length > 0) {
    await prisma.celePalmEnrollment.updateMany({
      where: { id: { in: enrollments.map((row) => row.id) } },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    await prisma.celePalmCredentialRef.updateMany({
      where: { enrollmentId: { in: enrollments.map((row) => row.id) }, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
  }
  await recordEvent(ownerUserId, "DEVICE_REVOKED", deviceId, deviceId);
  return updated;
}

export async function authenticateCelePalmDevice(input: {
  ownerUserId: string;
  deviceId: string;
  publicKeyRef: string;
  nonce: string;
  transactionRef?: string;
}) {
  const device = await prisma.celePalmDevice.findFirst({
    where: { id: input.deviceId, ownerUserId: input.ownerUserId },
  });
  if (!device || device.status !== "ACTIVE") throw new Error("Device is not active");
  if (device.publicKeyRef !== input.publicKeyRef) throw new Error("Device authentication failed");
  const consumed = await consumeCelePalmChallenge({
    userId: input.ownerUserId,
    nonce: input.nonce,
    transactionRef: input.transactionRef,
  });
  await prisma.celePalmDevice.update({
    where: { id: device.id },
    data: { lastSeenAt: new Date() },
  });
  await recordEvent(input.ownerUserId, "DEVICE_AUTHENTICATED", device.id, device.id);
  return { deviceId: device.id, authenticated: true as const, match: consumed };
}

export async function startCelePalmEnrollment(
  userId: string,
  deviceId: string,
  options?: { palmSide?: "LEFT" | "RIGHT"; purpose?: string }
) {
  if (!findActiveConsent(getCelePalmConsentStore(), userId)) {
    throw new Error("Consent is required before enrollment.");
  }
  const device = await prisma.celePalmDevice.findFirst({
    where: { id: deviceId, ownerUserId: userId, status: "ACTIVE" },
  });
  if (!device) throw new Error("Activate a registered device before enrollment.");
  const enrollment = await prisma.celePalmEnrollment.create({
    data: {
      userId,
      deviceId,
      status: "STARTED",
      livenessStatus: "NOT_CHECKED",
      palmSide: options?.palmSide,
      purpose: options?.purpose?.slice(0, 80) || "CELEYOU_PUBLIC_PROFILE_SHARE",
      qualityStatus: "NOT_ASSESSED",
    },
  });
  await recordEvent(userId, "ENROLLMENT_STARTED", enrollment.id, deviceId);
  return enrollment;
}

export async function ensureCelePalmSmartphoneChannel(userId: string) {
  if (!findActiveConsent(getCelePalmConsentStore(), userId)) {
    throw new Error("Consent is required before enrollment.");
  }
  const existing = await prisma.celePalmDevice.findFirst({
    where: {
      ownerUserId: userId,
      hardwareClass: "smartphone-rgb-camera",
      status: { not: "REVOKED" },
    },
  });
  if (existing) {
    if (existing.status !== "ACTIVE") {
      return activateCelePalmDevice(userId, existing.id);
    }
    return existing;
  }
  const registered = await registerCelePalmDevice({
    ownerUserId: userId,
    label: "Smartphone RGB camera",
    hardwareClass: "smartphone-rgb-camera",
    publicKeyRef: `camera-channel:${userId}`,
  });
  return activateCelePalmDevice(userId, registered.id);
}

export async function completeCelePalmEnrollment(userId: string, enrollmentId: string) {
  const enrollment = await prisma.celePalmEnrollment.findFirst({
    where: { id: enrollmentId, userId },
  });
  if (!enrollment || enrollment.status === "REVOKED") throw new Error("Enrollment not found");
  const provider = getCelePalmProvider();
  const liveness = await provider.checkLiveness();
  if (!provider.recognizes || !liveness.live) {
    const blocked = await prisma.celePalmEnrollment.update({
      where: { id: enrollmentId },
      data: { status: "BLOCKED_MATCHER", livenessStatus: liveness.reason },
    });
    await recordEvent(userId, "ENROLLMENT_BLOCKED", "MATCHER_NOT_CONFIGURED", enrollment.deviceId);
    return { enrollment: blocked, credentialRef: null, matched: false as const, liveMoney: false as const };
  }
  throw new Error("Genuine enrollment requires an approved SDK.");
}

export async function issueCelePalmChallenge(input: {
  userId: string;
  purpose: string;
  transactionRef?: string;
}) {
  const nonce = randomBytes(24).toString("hex");
  const challenge = await prisma.celePalmAuthChallenge.create({
    data: {
      userId: input.userId,
      nonce,
      purpose: input.purpose.slice(0, 80),
      transactionRef: input.transactionRef?.slice(0, 120),
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    },
  });
  await recordEvent(input.userId, "CHALLENGE_ISSUED", challenge.id);
  return { id: challenge.id, nonce: challenge.nonce, expiresAt: challenge.expiresAt.toISOString() };
}

export async function consumeCelePalmChallenge(input: {
  userId: string;
  nonce: string;
  transactionRef?: string;
}) {
  const challenge = await prisma.celePalmAuthChallenge.findUnique({ where: { nonce: input.nonce } });
  if (!challenge || challenge.userId !== input.userId) throw new Error("Challenge not found");
  if (challenge.consumedAt) throw new Error("Challenge already used");
  if (challenge.expiresAt.getTime() <= Date.now()) throw new Error("Challenge expired");
  if (challenge.transactionRef && challenge.transactionRef !== input.transactionRef) {
    throw new Error("Challenge is bound to a different transaction");
  }
  await prisma.celePalmAuthChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });
  const provider = getCelePalmProvider();
  await recordEvent(input.userId, "CHALLENGE_CONSUMED", challenge.id);
  return {
    accepted: false as const,
    reason: provider.recognizes ? "LIVENESS_REQUIRED" : "MATCHER_NOT_CONFIGURED",
    authorizesPayments: false as const,
    alternativeAuthentication: ["PIN", "SESSION", "QR", "NFC"] as const,
  };
}

export async function withdrawCelePalmLifecycle(userId: string) {
  const now = new Date();
  revokeAllCameraCredentialsForUser(getCelePalmCameraCredentialStore(), userId, now);
  await prisma.celePalmDevice.updateMany({
    where: { ownerUserId: userId, status: { not: "REVOKED" } },
    data: { status: "REVOKED", revokedAt: now },
  });
  await prisma.celePalmEnrollment.updateMany({
    where: { userId, status: { not: "REVOKED" } },
    data: { status: "REVOKED", revokedAt: now },
  });
    await prisma.celePalmCredentialRef.updateMany({
      where: { userId, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: now },
    });
  await prisma.celePalmChannelPreference.updateMany({
    where: { userId },
    data: {
      publicDiscoveryOptIn: false,
      paymentRecipientOptIn: false,
      leftPalmStatus: "REVOKED",
      rightPalmStatus: "REVOKED",
      suspendedAt: now,
    },
  }).catch(() => undefined);
  await recordEvent(userId, "CONSENT_WITHDRAWN", "lifecycle-revoked");
}

export async function revokeCelePalmCredential(userId: string, credentialId: string) {
  const row = await prisma.celePalmCredentialRef.findFirst({
    where: { id: credentialId, userId },
  });
  if (!row) throw new Error("Credential not found");
  const updated = await prisma.celePalmCredentialRef.update({
    where: { id: credentialId },
    data: { status: "REVOKED", revokedAt: new Date() },
  });
  await recordEvent(userId, "CREDENTIAL_REVOKED", credentialId);
  return updated;
}

export async function listCelePalmDevices(ownerUserId: string, page = 1, limit = 20) {
  const take = Math.min(50, Math.max(1, limit));
  const safePage = Math.max(1, page);
  const where = { ownerUserId };
  const [total, items] = await Promise.all([
    prisma.celePalmDevice.count({ where }),
    prisma.celePalmDevice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * take,
      take,
      select: {
        id: true,
        label: true,
        hardwareClass: true,
        publicKeyRef: true,
        status: true,
        lastSeenAt: true,
        createdAt: true,
        revokedAt: true,
      },
    }),
  ]);
  return { items, total, page: safePage, limit: take, pages: Math.max(1, Math.ceil(total / take) || 1) };
}

export async function listCelePalmSecurityHistory(userId: string, page = 1, limit = 20) {
  const take = Math.min(50, Math.max(1, limit));
  const safePage = Math.max(1, page);
  const where = { userId };
  const [total, items] = await Promise.all([
    prisma.celePalmSecurityEvent.count({ where }),
    prisma.celePalmSecurityEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * take,
      take,
    }),
  ]);
  return { items, total, page: safePage, limit: take, pages: Math.max(1, Math.ceil(total / take) || 1) };
}

export async function adminListCelePalmDevices(page = 1, limit = 20) {
  const take = Math.min(50, Math.max(1, limit));
  const safePage = Math.max(1, page);
  const [total, items] = await Promise.all([
    prisma.celePalmDevice.count(),
    prisma.celePalmDevice.findMany({
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * take,
      take,
      select: {
        id: true,
        ownerUserId: true,
        label: true,
        hardwareClass: true,
        status: true,
        createdAt: true,
        revokedAt: true,
      },
    }),
  ]);
  return {
    items,
    total,
    page: safePage,
    limit: take,
    pages: Math.max(1, Math.ceil(total / take) || 1),
    templatesStored: false as const,
  };
}

export function newSyntheticDeviceKeyRef(): string {
  return `synthetic-device-key:${randomUUID()}`;
}
