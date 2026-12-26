import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  descriptorPassesEnrollmentQuality,
  type VisiblePalmDescriptor,
} from "@/lib/celepalm/camera-descriptor";
import {
  getCelePalmCameraCredentialStore,
  listActiveCameraCredentialsForUser,
  upsertCameraCredential,
} from "@/lib/celepalm/camera-credential-store";
import { recordCelePalmSecurityActivity } from "@/services/celepalm/security-notify.service";
import {
  CAMERA_CREDENTIAL_PROVIDER_ID,
  isCelePalmCameraCredentialStorageEnabled,
} from "@/lib/celepalm/camera-credentials";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import {
  ensureCelePalmSmartphoneChannel,
  startCelePalmEnrollment,
} from "@/services/celepalm/lifecycle.service";

export async function enrollCameraVisiblePalmCredential(input: {
  userId: string;
  palmSide: "LEFT" | "RIGHT";
  descriptors: VisiblePalmDescriptor[];
}): Promise<{
  credentialId: string;
  enrollmentId: string;
  assurance: string;
  templatesStored: true;
  authorizesPayments: false;
  sampleCount: number;
}> {
  if (!isCelePalmCameraCredentialStorageEnabled()) {
    throw new Error("CAMERA_CREDENTIAL_STORAGE_DISABLED");
  }
  if (!findActiveConsent(getCelePalmConsentStore(), input.userId)) {
    throw new Error("Consent is required before enrollment.");
  }
  if (input.descriptors.length < 1 || input.descriptors.length > 4) {
    throw new Error("Between one and four capture samples are required.");
  }
  for (const d of input.descriptors) {
    if (d.palmSide !== input.palmSide) throw new Error("Palm side mismatch.");
    const q = descriptorPassesEnrollmentQuality(d);
    if (!q.ok) throw new Error(q.reason ?? "CAPTURE_QUALITY_LOW");
  }

  const device = await ensureCelePalmSmartphoneChannel(input.userId);
  const enrollment = await startCelePalmEnrollment(input.userId, device.id, {
    palmSide: input.palmSide,
    purpose: "CELEYOU_CAMERA_VISIBLE_PALM",
  });

  const store = getCelePalmCameraCredentialStore();
  const stored = upsertCameraCredential({
    store,
    userId: input.userId,
    palmSide: input.palmSide,
    descriptors: input.descriptors,
    id: randomUUID(),
  });

  await prisma.celePalmEnrollment.update({
    where: { id: enrollment.id },
    data: {
      status: "COMPLETED",
      qualityStatus: "CAMERA_DESCRIPTOR",
      livenessStatus: "NOT_AVAILABLE_RGB",
      credentialRef: stored.id,
    },
  });

  const credentialRef = await prisma.celePalmCredentialRef.create({
    data: {
      userId: input.userId,
      enrollmentId: enrollment.id,
      providerId: CAMERA_CREDENTIAL_PROVIDER_ID,
      reference: stored.id,
      status: "ACTIVE",
    },
  });

  const field = input.palmSide === "LEFT" ? "leftPalmStatus" : "rightPalmStatus";
  await prisma.celePalmChannelPreference.upsert({
    where: { userId: input.userId },
    create: {
      userId: input.userId,
      leftPalmStatus: input.palmSide === "LEFT" ? "ENROLLED_CAMERA_LOW" : "NOT_ENROLLED",
      rightPalmStatus: input.palmSide === "RIGHT" ? "ENROLLED_CAMERA_LOW" : "NOT_ENROLLED",
    },
    update: { [field]: "ENROLLED_CAMERA_LOW" },
  });

  await recordCelePalmSecurityActivity({
    userId: input.userId,
    deviceId: device.id,
    kind: "ENROLLMENT_CAMERA_DESCRIPTOR",
    detail: `${input.palmSide}:${stored.id}:${credentialRef.id}`,
    notify: true,
  });

  return {
    credentialId: stored.id,
    enrollmentId: enrollment.id,
    assurance: stored.assuranceLevel,
    templatesStored: true,
    authorizesPayments: false,
    sampleCount: stored.sampleCount,
  };
}

/** Replace flow: write new descriptor first; old side credential is dropped only after store write succeeds. */
export async function replaceCameraVisiblePalmCredential(input: {
  userId: string;
  palmSide: "LEFT" | "RIGHT";
  descriptors: VisiblePalmDescriptor[];
}): Promise<ReturnType<typeof enrollCameraVisiblePalmCredential>> {
  const store = getCelePalmCameraCredentialStore();
  const prior = listActiveCameraCredentialsForUser(store, input.userId).filter(
    (c) => c.palmSide === input.palmSide
  );
  const result = await enrollCameraVisiblePalmCredential(input);
  await recordCelePalmSecurityActivity({
    userId: input.userId,
    kind: "PALM_REPLACED",
    detail: `${input.palmSide}:${prior.map((p) => p.id).join(",")}->${result.credentialId}`,
    notify: true,
  });
  return result;
}