import { prisma } from "@/lib/prisma";
import { recordSecurityAuditEvent } from "@/lib/authorization/audit";

export async function listTrustedDevices(userId: string, page = 1, limit = 20) {
  const where = { userId, revokedAt: null };
  const [total, items] = await Promise.all([
    prisma.trustedDevice.count({ where }),
    prisma.trustedDevice.findMany({
      where,
      orderBy: { lastSeenAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        label: true,
        lastSeenAt: true,
        createdAt: true,
      },
    }),
  ]);
  return { total, items };
}

export async function rememberTrustedDevice(input: {
  userId: string;
  fingerprint: string;
  label: string;
}) {
  const fingerprint = input.fingerprint.trim().slice(0, 180);
  if (!fingerprint) return;
  await prisma.trustedDevice.upsert({
    where: { userId_fingerprint: { userId: input.userId, fingerprint } },
    update: {
      lastSeenAt: new Date(),
      revokedAt: null,
      label: input.label.trim().slice(0, 80) || "Passkey",
    },
    create: {
      userId: input.userId,
      fingerprint,
      label: input.label.trim().slice(0, 80) || "Passkey",
    },
  });
}

export async function revokeTrustedDevice(userId: string, deviceId: string) {
  const updated = await prisma.trustedDevice.updateMany({
    where: { id: deviceId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (updated.count !== 1) throw new Error("Device not found.");
  await recordSecurityAuditEvent({
    userId,
    kind: "device.revoked",
    detail: "A trusted device record was revoked.",
  });
}
