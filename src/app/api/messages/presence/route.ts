import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";

/**
 * Privacy-aware CeleMe presence.
 * Heartbeats only persist for the caller. Peer lookup returns lastSeen only when
 * the peer opted into shareOnlinePresence and is not blocked either way.
 */
export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const privacy = await prisma.userEcosystemPrivacySetting.findUnique({
    where: { userId: session.user.id },
    select: { shareOnlinePresence: true },
  });
  if (!privacy?.shareOnlinePresence) {
    return NextResponse.json({
      success: true,
      data: { recorded: false, reason: "presence_sharing_disabled" },
    });
  }

  await prisma.celeMePresence.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, lastSeenAt: new Date() },
    update: { lastSeenAt: new Date() },
  });
  return NextResponse.json({ success: true, data: { recorded: true } });
}

const getSchema = z.object({
  userId: z.string().min(1),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const parsed = getSchema.safeParse({ userId: url.searchParams.get("userId") });
  if (!parsed.success) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const peerId = parsed.data.userId;
  if (await messageService.isBlockedEitherWay(session.user.id, peerId)) {
    return NextResponse.json({ success: true, data: { visible: false, lastSeenAt: null } });
  }

  const privacy = await prisma.userEcosystemPrivacySetting.findUnique({
    where: { userId: peerId },
    select: { shareOnlinePresence: true },
  });
  if (!privacy?.shareOnlinePresence) {
    return NextResponse.json({ success: true, data: { visible: false, lastSeenAt: null } });
  }

  const row = await prisma.celeMePresence.findUnique({ where: { userId: peerId } });
  return NextResponse.json({
    success: true,
    data: {
      visible: true,
      lastSeenAt: row?.lastSeenAt?.toISOString() ?? null,
    },
  });
}
