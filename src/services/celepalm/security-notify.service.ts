import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { notificationService } from "@/services/notifications/notification.service";

const SIGNIFICANT_KINDS = new Set([
  "ENROLLMENT_CAMERA_DESCRIPTOR",
  "CREDENTIAL_REVOKED",
  "PALM_SIDE_REVOKED",
  "PALM_REPLACED",
  "PALM_PRIMARY_CHANGED",
  "PALM_DISABLED",
  "PALM_ENABLED",
  "PERMISSIONS_CHANGED",
  "CONSENT_WITHDRAWN",
  "DEVICE_REVOKED",
  "TERMINAL_REGISTERED",
  "TERMINAL_REVOKED",
]);

export async function recordCelePalmSecurityActivity(input: {
  userId: string;
  kind: string;
  detail: string;
  deviceId?: string;
  notify?: boolean;
}) {
  await prisma.celePalmSecurityEvent.create({
    data: {
      userId: input.userId,
      deviceId: input.deviceId,
      kind: input.kind,
      detail: input.detail.slice(0, 500),
    },
  });

  const significant = SIGNIFICANT_KINDS.has(input.kind);
  if (!significant && input.notify !== true) return;

  await createAuditLog({
    userId: input.userId,
    action: "UPDATE",
    entity: "celepalm",
    entityId: input.userId,
    details: { kind: input.kind, detail: input.detail.slice(0, 200) },
  });

  if (input.notify === false) return;

  const title =
    input.kind === "CONSENT_WITHDRAWN" || input.kind === "CREDENTIAL_REVOKED"
      ? "CelePalm security update"
      : "CelePalm biometric settings changed";

  const message =
    input.kind === "PALM_REPLACED"
      ? "A palm credential was replaced on your account. QR and NFC are unchanged."
      : input.kind === "PALM_SIDE_REVOKED"
        ? "A palm side was revoked. Use Smart QR, NFC, PIN, or a passkey as fallback."
        : input.kind === "PERMISSIONS_CHANGED"
          ? "CelePalm authorization permissions were updated."
          : "Review CelePalm in CeleYou if you did not make this change.";

  await notificationService
    .notify(input.userId, {
      title,
      message,
      type: "CELEPALM",
      link: "/dashboard/celeid/celepalm",
    })
    .catch(() => undefined);
}