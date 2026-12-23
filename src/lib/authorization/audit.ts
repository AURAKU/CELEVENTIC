import { prisma } from "@/lib/prisma";

export async function recordSecurityAuditEvent(input: {
  userId?: string | null;
  kind: string;
  detail: string;
}): Promise<void> {
  const detail = input.detail.replace(/\b\d{4,6}\b/g, "[redacted]").slice(0, 500);
  await prisma.securityAuditEvent.create({
    data: {
      userId: input.userId ?? null,
      kind: input.kind.slice(0, 80),
      detail,
    },
  });
}
