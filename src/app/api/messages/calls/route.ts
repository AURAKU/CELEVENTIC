import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getCeleMeCallCapability } from "@/lib/celeme/call-capability";
import {
  acceptCall,
  hangupCall,
  inviteCall,
  rejectCall,
  signalCall,
} from "@/services/messages/call.service";

/**
 * CeleMe calling.
 * Current customer release: DEFERRED — NOT AVAILABLE TO CUSTOMERS.
 * GET capability, history, pending, and recover return 501 while deferred.
 * Call records stay stored without advertising calling UI or provider status.
 * POST invite/accept/reject/hangup/signal is rejected while deferred.
 * Signaling and accept are not a connected call.
 */

function deferredResponse(capability: ReturnType<typeof getCeleMeCallCapability>) {
  return NextResponse.json(
    {
      error: "CeleMe calling is not available in this environment",
      code: capability.reason,
      legacyCode: "CM4_INFRASTRUCTURE_REQUIRED",
      classification: capability.classification,
      mediaConnected: false,
      iceServers: [],
    },
    { status: 501 }
  );
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const capability = getCeleMeCallCapability(process.env, { actorUserId: session.user.id });
  const url = new URL(req.url);
  if (!capability.available) return deferredResponse(capability);
  if (url.searchParams.get("history") === "1") {
    const { listCallHistory } = await import("@/services/messages/call.service");
    const page = Number(url.searchParams.get("page") || "1") || 1;
    const data = await listCallHistory(session.user.id, page, 20);
    return NextResponse.json({ success: true, data });
  }
  if (url.searchParams.get("pending") === "1") {
    const { listPendingIncomingCalls } = await import("@/services/messages/call.service");
    const items = await listPendingIncomingCalls(session.user.id, 10);
    return NextResponse.json({ success: true, data: { items, mediaConnected: false } });
  }
  if (url.searchParams.get("recover") === "1") {
    const { listMissedCallEvents } = await import("@/services/messages/call.service");
    const cursor = Number(url.searchParams.get("cursor") || "0") || 0;
    const items = await listMissedCallEvents(session.user.id, cursor, 50);
    return NextResponse.json({ success: true, data: { items, mediaConnected: false } });
  }
  return NextResponse.json({
    success: true,
    data: {
      available: capability.available,
      oneToOneAvailable: capability.oneToOneAvailable,
      groupAvailable: capability.groupAvailable,
      customerAvailable: capability.customerAvailable,
      classification: capability.classification,
      reason: capability.reason,
      iceServers: capability.iceServers,
      turnConfigured: capability.turnConfigured,
      turnBrowserCredentials: capability.turnBrowserCredentials,
      sfuConfigured: capability.sfuConfigured,
      e2eeClaimed: capability.e2eeClaimed,
    },
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("invite"),
    threadId: z.string().min(1).max(120),
    recipientId: z.string().min(1).max(80),
    media: z.enum(["audio", "video"]),
  }),
  z.object({ action: z.literal("accept"), callId: z.string().min(1).max(80) }),
  z.object({ action: z.literal("reject"), callId: z.string().min(1).max(80) }),
  z.object({ action: z.literal("hangup"), callId: z.string().min(1).max(80) }),
  z.object({
    action: z.literal("signal"),
    callId: z.string().min(1).max(80),
    kind: z.enum(["offer", "answer", "ice"]),
    payload: z.record(z.string(), z.unknown()).optional(),
  }),
]);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const capability = getCeleMeCallCapability(process.env, { actorUserId: session.user.id });
  if (!capability.available) {
    return deferredResponse(capability);
  }

  const limited = await rateLimit(`celeme:call:${session.user.id}`, 40, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many call signals. Wait a moment." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid call action." }, { status: 400 });
  }

  try {
    const userId = session.user.id;
    const body = parsed.data;
    if (body.action === "invite") {
      const call = await inviteCall({
        callerUserId: userId,
        threadId: body.threadId,
        calleeUserId: body.recipientId,
        media: body.media,
      });
      return NextResponse.json({
        success: true,
        data: { call, iceServers: capability.iceServers, mediaConnected: false },
      });
    }
    if (body.action === "accept") {
      const call = await acceptCall(userId, body.callId);
      return NextResponse.json({ success: true, data: { call, mediaConnected: false } });
    }
    if (body.action === "reject") {
      const call = await rejectCall(userId, body.callId);
      return NextResponse.json({ success: true, data: { call, mediaConnected: false } });
    }
    if (body.action === "hangup") {
      const call = await hangupCall(userId, body.callId);
      return NextResponse.json({ success: true, data: { call, mediaConnected: false } });
    }
    const signaled = await signalCall({
      userId,
      callId: body.callId,
      kind: body.kind,
      payload: body.payload ?? {},
    });
    return NextResponse.json({
      success: true,
      data: { ...signaled, iceServers: capability.iceServers },
    });
  } catch (error) {
    const status = typeof error === "object" && error && "httpStatus" in error ? Number((error as { httpStatus: number }).httpStatus) : 400;
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Call action failed",
        mediaConnected: false,
      },
      { status: Number.isFinite(status) ? status : 400 }
    );
  }
}
