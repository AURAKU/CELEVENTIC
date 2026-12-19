import { prisma } from "@/lib/prisma";
import { clampPage } from "@/lib/pagination";
import { requireCeleMeCallingCustomerAvailable } from "@/lib/celeme/call-capability";
import { enqueueOutboxEvent, userChannel } from "@/services/ecosystem/realtime-bus.service";
import { messageService } from "@/services/messages/message.service";

const CALL_MEDIA = new Set(["audio", "video"]);
const TERMINAL = new Set(["REJECTED", "ENDED", "MISSED", "FAILED"]);

export async function inviteCall(input: {
  callerUserId: string;
  threadId: string;
  calleeUserId: string;
  media: string;
}) {
  const capability = requireCeleMeCallingCustomerAvailable();
  if (!CALL_MEDIA.has(input.media)) throw new Error("Choose audio or video.");
  if (input.threadId.startsWith("group:") && !capability.groupAvailable) {
    throw Object.assign(new Error("Group calling needs an SFU."), {
      code: "CM4_SFU_REQUIRED",
      httpStatus: 501,
    });
  }
  await messageService.assertCallPeer(input.callerUserId, input.threadId, input.calleeUserId);
  const session = await prisma.celeMeCallSession.create({
    data: {
      threadId: input.threadId,
      callerUserId: input.callerUserId,
      calleeUserId: input.calleeUserId,
      media: input.media,
      status: "RINGING",
      mediaConnected: false,
    },
  });
  await enqueueOutboxEvent({
    domain: "messaging",
    eventType: "celeme.call.invite",
    channel: userChannel(input.calleeUserId),
    recipientUserId: input.calleeUserId,
    idempotencyKey: `celeme:call:invite:${session.id}`,
    payload: {
      callId: session.id,
      threadId: session.threadId,
      fromUserId: input.callerUserId,
      media: session.media,
      mediaConnected: false,
    },
  });
  return session;
}

async function loadParticipantCall(userId: string, callId: string) {
  const session = await prisma.celeMeCallSession.findUnique({ where: { id: callId } });
  if (!session || (session.callerUserId !== userId && session.calleeUserId !== userId)) {
    throw new Error("Call not found");
  }
  return session;
}

export async function acceptCall(userId: string, callId: string) {
  requireCeleMeCallingCustomerAvailable();
  const session = await loadParticipantCall(userId, callId);
  if (session.calleeUserId !== userId) throw new Error("Only the callee can accept this call.");
  if (session.status !== "RINGING") throw new Error("This call is no longer ringing.");
  const updated = await prisma.celeMeCallSession.update({
    where: { id: callId },
    data: { status: "ACCEPTED", acceptedAt: new Date(), mediaConnected: false },
  });
  await enqueueOutboxEvent({
    domain: "messaging",
    eventType: "celeme.call.accept",
    channel: userChannel(session.callerUserId),
    recipientUserId: session.callerUserId,
    idempotencyKey: `celeme:call:accept:${callId}`,
    payload: { callId, mediaConnected: false },
  });
  return updated;
}

export async function rejectCall(userId: string, callId: string) {
  requireCeleMeCallingCustomerAvailable();
  const session = await loadParticipantCall(userId, callId);
  if (session.calleeUserId !== userId) throw new Error("Only the callee can reject this call.");
  if (session.status !== "RINGING") throw new Error("This call is no longer ringing.");
  const updated = await prisma.celeMeCallSession.update({
    where: { id: callId },
    data: { status: "REJECTED", endedAt: new Date(), endReason: "rejected", mediaConnected: false },
  });
  await enqueueOutboxEvent({
    domain: "messaging",
    eventType: "celeme.call.reject",
    channel: userChannel(session.callerUserId),
    recipientUserId: session.callerUserId,
    idempotencyKey: `celeme:call:reject:${callId}`,
    payload: { callId, mediaConnected: false },
  });
  return updated;
}

export async function hangupCall(userId: string, callId: string, reason = "hangup") {
  requireCeleMeCallingCustomerAvailable();
  const session = await loadParticipantCall(userId, callId);
  if (TERMINAL.has(session.status)) return session;
  const updated = await prisma.celeMeCallSession.update({
    where: { id: callId },
    data: {
      status: session.status === "RINGING" ? "MISSED" : "ENDED",
      endedAt: new Date(),
      endReason: reason,
      mediaConnected: false,
    },
  });
  const peer = session.callerUserId === userId ? session.calleeUserId : session.callerUserId;
  await enqueueOutboxEvent({
    domain: "messaging",
    eventType: "celeme.call.hangup",
    channel: userChannel(peer),
    recipientUserId: peer,
    idempotencyKey: `celeme:call:hangup:${callId}:${userId}`,
    payload: { callId, mediaConnected: false },
  });
  return updated;
}

export async function signalCall(input: {
  userId: string;
  callId: string;
  kind: "offer" | "answer" | "ice";
  payload: Record<string, unknown>;
}) {
  requireCeleMeCallingCustomerAvailable();
  const session = await loadParticipantCall(input.userId, input.callId);
  if (session.status !== "ACCEPTED" && session.status !== "RINGING") {
    throw new Error("This call cannot receive signaling.");
  }
  const peer = session.callerUserId === input.userId ? session.calleeUserId : session.callerUserId;
  await enqueueOutboxEvent({
    domain: "messaging",
    eventType: "celeme.call.signal",
    channel: userChannel(peer),
    recipientUserId: peer,
    idempotencyKey: `celeme:call:signal:${input.callId}:${input.kind}:${input.userId}:${Date.now()}`,
    payload: {
      callId: input.callId,
      threadId: session.threadId,
      fromUserId: input.userId,
      kind: input.kind,
      payload: input.payload,
      mediaConnected: false,
    },
  });
  return { signaled: true, mediaConnected: false as const };
}

export async function listPendingIncomingCalls(userId: string, limit = 10) {
  requireCeleMeCallingCustomerAvailable();
  const take = Math.min(20, Math.max(1, limit));
  return prisma.celeMeCallSession.findMany({
    where: { calleeUserId: userId, status: "RINGING" },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function listMissedCallEvents(userId: string, cursor = 0, limit = 50) {
  requireCeleMeCallingCustomerAvailable();
  const take = Math.min(50, Math.max(1, limit));
  const rows = await prisma.ecosystemOutboxEvent.findMany({
    where: {
      recipientUserId: userId,
      eventType: { startsWith: "celeme.call." },
      streamSeq: { gt: Math.max(0, cursor) },
    },
    orderBy: { streamSeq: "asc" },
    take,
    select: {
      streamSeq: true,
      eventType: true,
      payloadJson: true,
      createdAt: true,
    },
  });
  return rows.map((row) => ({
    streamSeq: row.streamSeq,
    eventType: row.eventType,
    createdAt: row.createdAt.toISOString(),
    payload: JSON.parse(row.payloadJson) as Record<string, unknown>,
    mediaConnected: false as const,
  }));
}

export async function listCallHistory(userId: string, page = 1, limit = 20) {
  requireCeleMeCallingCustomerAvailable();
  const take = Math.min(50, Math.max(1, limit));
  const safePage = Math.max(1, clampPage(page));
  const where = { OR: [{ callerUserId: userId }, { calleeUserId: userId }] };
  const [total, items] = await Promise.all([
    prisma.celeMeCallSession.count({ where }),
    prisma.celeMeCallSession.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * take,
      take,
    }),
  ]);
  return {
    items,
    total,
    page: safePage,
    limit: take,
    pages: Math.max(1, Math.ceil(total / take)),
  };
}
