import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { DEFAULT_AUTHORIZATION_POLICY, parseAuthorizationPolicy } from "@/lib/authorization/policy";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [policy, events] = await Promise.all([
    prisma.authorizationPolicyRecord.findUnique({ where: { key: "default" } }),
    prisma.securityAuditEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, userId: true, kind: true, detail: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({
    success: true,
    data: {
      policy: policy ? parseAuthorizationPolicy(JSON.parse(policy.valueJson)) : DEFAULT_AUTHORIZATION_POLICY,
      events: events.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
      secrets: {
        passwords: false,
        pins: false,
        biometricTemplates: false,
        authenticatorPrivateKeys: false,
      },
    },
  });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { policy?: unknown } | null;
  const policy = parseAuthorizationPolicy(body?.policy);
  await prisma.authorizationPolicyRecord.upsert({
    where: { key: "default" },
    update: { valueJson: JSON.stringify(policy), updatedBy: session.user.id },
    create: { key: "default", valueJson: JSON.stringify(policy), updatedBy: session.user.id },
  });
  return NextResponse.json({ success: true, data: { policy } });
}
