/**
 * CelePalm channel preferences and palm-side status.
 * Stores opt-in flags and enrollment status only. Never stores images or templates.
 */

import { prisma } from "@/lib/prisma";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import {
  countActiveCameraCredentials,
  getCelePalmCameraCredentialStore,
  listActiveCameraCredentialsForUser,
  revokeAllCameraCredentialsForUser,
} from "@/lib/celepalm/camera-credential-store";

export type CelePalmChannelPreferenceView = {
  userId: string;
  publicDiscoveryOptIn: boolean;
  paymentRecipientOptIn: boolean;
  leftPalmStatus: string;
  rightPalmStatus: string;
  suspended: boolean;
  suspendedAt: string | null;
  consentActive: boolean;
  matchingReady: boolean;
  templatesStored: boolean;
  cameraCredentialAssurance: string | null;
};

function view(
  userId: string,
  row: {
    publicDiscoveryOptIn: boolean;
    paymentRecipientOptIn: boolean;
    leftPalmStatus: string;
    rightPalmStatus: string;
    suspendedAt: Date | null;
  } | null
): CelePalmChannelPreferenceView {
  const creds = listActiveCameraCredentialsForUser(getCelePalmCameraCredentialStore(), userId);
  return {
    userId,
    publicDiscoveryOptIn: row?.publicDiscoveryOptIn ?? false,
    paymentRecipientOptIn: row?.paymentRecipientOptIn ?? false,
    leftPalmStatus: row?.leftPalmStatus ?? "NOT_ENROLLED",
    rightPalmStatus: row?.rightPalmStatus ?? "NOT_ENROLLED",
    suspended: Boolean(row?.suspendedAt),
    suspendedAt: row?.suspendedAt?.toISOString() ?? null,
    consentActive: Boolean(findActiveConsent(getCelePalmConsentStore(), userId)),
    matchingReady: getCelePalmMatcher().recognizes,
    templatesStored: creds.length > 0,
    cameraCredentialAssurance: creds[0]?.assuranceLevel ?? null,
  };
}

export async function getCelePalmChannelPreference(userId: string): Promise<CelePalmChannelPreferenceView> {
  const row = await prisma.celePalmChannelPreference.findUnique({ where: { userId } });
  return view(userId, row);
}

export async function upsertCelePalmChannelPreference(
  userId: string,
  patch: {
    publicDiscoveryOptIn?: boolean;
    paymentRecipientOptIn?: boolean;
    suspend?: boolean;
  }
): Promise<CelePalmChannelPreferenceView> {
  const existing = await prisma.celePalmChannelPreference.findUnique({ where: { userId } });
  const suspendedAt =
    patch.suspend === true ? new Date() : patch.suspend === false ? null : existing?.suspendedAt ?? null;
  const row = await prisma.celePalmChannelPreference.upsert({
    where: { userId },
    create: {
      userId,
      publicDiscoveryOptIn: patch.publicDiscoveryOptIn ?? false,
      paymentRecipientOptIn: patch.paymentRecipientOptIn ?? false,
      suspendedAt: patch.suspend === true ? new Date() : null,
    },
    update: {
      publicDiscoveryOptIn: patch.publicDiscoveryOptIn ?? existing?.publicDiscoveryOptIn ?? false,
      paymentRecipientOptIn: patch.paymentRecipientOptIn ?? existing?.paymentRecipientOptIn ?? false,
      suspendedAt,
    },
  });
  return view(userId, row);
}

export async function markCelePalmSideBlocked(userId: string, side: "LEFT" | "RIGHT") {
  const field = side === "LEFT" ? "leftPalmStatus" : "rightPalmStatus";
  await prisma.celePalmChannelPreference.upsert({
    where: { userId },
    create: {
      userId,
      leftPalmStatus: side === "LEFT" ? "BLOCKED_MATCHER" : "NOT_ENROLLED",
      rightPalmStatus: side === "RIGHT" ? "BLOCKED_MATCHER" : "NOT_ENROLLED",
    },
    update: { [field]: "BLOCKED_MATCHER" },
  });
}

export async function revokeCelePalmChannel(userId: string) {
  const now = new Date();
  revokeAllCameraCredentialsForUser(getCelePalmCameraCredentialStore(), userId, now);
  await prisma.celePalmChannelPreference.upsert({
    where: { userId },
    create: {
      userId,
      publicDiscoveryOptIn: false,
      paymentRecipientOptIn: false,
      leftPalmStatus: "REVOKED",
      rightPalmStatus: "REVOKED",
      suspendedAt: now,
    },
    update: {
      publicDiscoveryOptIn: false,
      paymentRecipientOptIn: false,
      leftPalmStatus: "REVOKED",
      rightPalmStatus: "REVOKED",
      suspendedAt: now,
    },
  });
}

export async function adminCelePalmEnrollmentStats() {
  const [preferences, enrollments, blocked, credentials] = await Promise.all([
    prisma.celePalmChannelPreference.count(),
    prisma.celePalmEnrollment.count(),
    prisma.celePalmEnrollment.count({ where: { status: "BLOCKED_MATCHER" } }),
    prisma.celePalmCredentialRef.count({ where: { status: "ACTIVE" } }),
  ]);
  return {
    preferenceRows: preferences,
    enrollmentRows: enrollments,
    blockedMatcherRows: blocked,
    activeCredentialRefs: credentials,
    templatesStored: countActiveCameraCredentials(getCelePalmCameraCredentialStore()) > 0,
    cameraCredentialRows: countActiveCameraCredentials(getCelePalmCameraCredentialStore()),
    matchingReady: getCelePalmMatcher().recognizes,
  };
}
