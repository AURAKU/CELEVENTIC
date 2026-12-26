import {
  getCelePalmCameraCredentialStore,
  listActiveCameraCredentialsForUser,
  revokeCameraCredentialForSide,
} from "@/lib/celepalm/camera-credential-store";
import {
  getCelePalmPalmRoleStore,
  getOrCreatePalmRole,
  upsertPalmRole,
  type CelePalmSide,
} from "@/lib/celepalm/palm-management-store";
import { getCelePalmChannelPreference } from "@/services/celepalm/channel-preference.service";
import { listCelePalmSecurityHistory, revokeCelePalmCredential } from "@/services/celepalm/lifecycle.service";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";
import { prisma } from "@/lib/prisma";

export type PalmManagementView = {
  channel: Awaited<ReturnType<typeof getCelePalmChannelPreference>>;
  roles: ReturnType<typeof getOrCreatePalmRole>;
  credentials: Array<{
    palmSide: CelePalmSide;
    assurance: string;
    enrolledAt: string;
    sampleCount: number;
    disabled: boolean;
  }>;
  recovery: {
    qrNfcFallback: true;
    pinOrPasskey: true;
    accountRecoveryPath: "/dashboard/security";
  };
  authorizesPayments: false;
};

export async function getPalmManagementView(userId: string): Promise<PalmManagementView> {
  const store = getCelePalmPalmRoleStore();
  const roles = getOrCreatePalmRole(store, userId);
  const channel = await getCelePalmChannelPreference(userId);
  const creds = listActiveCameraCredentialsForUser(getCelePalmCameraCredentialStore(), userId);
  const enrolledSides = new Set(creds.map((c) => c.palmSide));
  if (enrolledSides.has("LEFT") && enrolledSides.has("RIGHT")) {
    if (!roles.primarySide) {
      roles.primarySide = "RIGHT";
      roles.alternativeSide = "LEFT";
      upsertPalmRole(store, roles);
    } else if (!roles.alternativeSide) {
      roles.alternativeSide = roles.primarySide === "LEFT" ? "RIGHT" : "LEFT";
      upsertPalmRole(store, roles);
    }
  }
  return {
    channel,
    roles: getOrCreatePalmRole(store, userId),
    credentials: creds.map((c) => ({
      palmSide: c.palmSide,
      assurance: c.assuranceLevel,
      enrolledAt: c.enrolledAt,
      sampleCount: c.sampleCount,
      disabled: c.palmSide === "LEFT" ? roles.disabledSides.left : roles.disabledSides.right,
    })),
    recovery: {
      qrNfcFallback: true,
      pinOrPasskey: true,
      accountRecoveryPath: "/dashboard/security",
    },
    authorizesPayments: false,
  };
}

export async function setPrimaryPalmSide(userId: string, side: CelePalmSide) {
  const store = getCelePalmPalmRoleStore();
  const roles = getOrCreatePalmRole(store, userId);
  const creds = listActiveCameraCredentialsForUser(getCelePalmCameraCredentialStore(), userId);
  if (!creds.some((c) => c.palmSide === side)) throw new Error("PALM_NOT_ENROLLED");
  const alternative =
    creds.find((c) => c.palmSide !== side)?.palmSide ??
    (side === "LEFT" ? "RIGHT" : "LEFT");
  const next = {
    ...roles,
    primarySide: side,
    alternativeSide: creds.length > 1 ? alternative : null,
  };
  upsertPalmRole(store, next);
  await recordCelePalmSecurityActivity({
    userId,
    kind: "PALM_PRIMARY_CHANGED",
    detail: side,
    notify: true,
  });
  return next;
}

export async function updatePalmPermissions(
  userId: string,
  patch: { accountVerification?: boolean; eventAdmission?: boolean }
) {
  const store = getCelePalmPalmRoleStore();
  const roles = getOrCreatePalmRole(store, userId);
  const next = {
    ...roles,
    permissions: {
      ...roles.permissions,
      accountVerification: patch.accountVerification ?? roles.permissions.accountVerification,
      eventAdmission: patch.eventAdmission ?? roles.permissions.eventAdmission,
      paymentAuthorization: false as const,
    },
  };
  upsertPalmRole(store, next);
  await recordCelePalmSecurityActivity({
    userId,
    kind: "PERMISSIONS_CHANGED",
    detail: JSON.stringify(next.permissions),
    notify: true,
  });
  return next.permissions;
}

export async function setPalmSideDisabled(userId: string, side: CelePalmSide, disabled: boolean) {
  const store = getCelePalmPalmRoleStore();
  const roles = getOrCreatePalmRole(store, userId);
  const next = {
    ...roles,
    disabledSides: {
      left: side === "LEFT" ? disabled : roles.disabledSides.left,
      right: side === "RIGHT" ? disabled : roles.disabledSides.right,
    },
  };
  upsertPalmRole(store, next);
  await recordCelePalmSecurityActivity({
    userId,
    kind: disabled ? "PALM_DISABLED" : "PALM_ENABLED",
    detail: side,
    notify: true,
  });
  return next;
}

export async function revokePalmSide(userId: string, side: CelePalmSide) {
  const revokedCount = revokeCameraCredentialForSide(getCelePalmCameraCredentialStore(), userId, side);
  const field = side === "LEFT" ? "leftPalmStatus" : "rightPalmStatus";
  await prisma.celePalmChannelPreference.upsert({
    where: { userId },
    create: {
      userId,
      leftPalmStatus: side === "LEFT" ? "REVOKED" : "NOT_ENROLLED",
      rightPalmStatus: side === "RIGHT" ? "REVOKED" : "NOT_ENROLLED",
    },
    update: { [field]: "REVOKED" },
  });
  const refs = await prisma.celePalmCredentialRef.findMany({
    where: { userId, status: "ACTIVE" },
    select: { id: true, enrollmentId: true },
  });
  for (const ref of refs) {
    const enrollment = await prisma.celePalmEnrollment.findFirst({
      where: { id: ref.enrollmentId, palmSide: side },
    });
    if (enrollment) await revokeCelePalmCredential(userId, ref.id);
  }
  const store = getCelePalmPalmRoleStore();
  const roles = getOrCreatePalmRole(store, userId);
  if (roles.primarySide === side) roles.primarySide = null;
  if (roles.alternativeSide === side) roles.alternativeSide = null;
  upsertPalmRole(store, roles);
  await recordCelePalmSecurityActivity({
    userId,
    kind: "PALM_SIDE_REVOKED",
    detail: `${side}:${revokedCount}`,
    notify: true,
  });
  return { revokedCount, side };
}

export async function listPalmSecurityActivity(userId: string, page = 1, limit = 20) {
  return listCelePalmSecurityHistory(userId, page, limit);
}