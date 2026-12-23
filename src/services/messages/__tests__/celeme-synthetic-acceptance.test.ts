import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";
import {
  acceptCall,
  hangupCall,
  inviteCall,
  listCallHistory,
  listMissedCallEvents,
  listPendingIncomingCalls,
  rejectCall,
  signalCall,
} from "@/services/messages/call.service";

const RUN = randomUUID().slice(0, 8);

async function createSyntheticUser(label: string) {
  return prisma.user.create({
    data: {
      email: `celeme-synth-${label}-${RUN}@example.test`,
      name: `CeleMe synthetic ${label}`,
      username: `celeme_${label}_${RUN}`,
    },
    select: { id: true },
  });
}

describe("CeleMe synthetic-account service acceptance", () => {
  const createdIds: string[] = [];

  after(async () => {
    if (createdIds.length === 0) return;
    await prisma.celeMeCallSession.deleteMany({
      where: { OR: [{ callerUserId: { in: createdIds } }, { calleeUserId: { in: createdIds } }] },
    }).catch(() => undefined);
    await prisma.celeMeSafetyReport.deleteMany({ where: { reporterUserId: { in: createdIds } } }).catch(() => undefined);
    await prisma.celeMeUserBlock.deleteMany({
      where: { OR: [{ blockerUserId: { in: createdIds } }, { blockedUserId: { in: createdIds } }] },
    }).catch(() => undefined);
    await prisma.userMessage.deleteMany({
      where: { OR: [{ senderId: { in: createdIds } }, { recipientId: { in: createdIds } }] },
    }).catch(() => undefined);
    await prisma.notification.deleteMany({ where: { userId: { in: createdIds } } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: createdIds } } }).catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
  });

  it("exchanges direct and group messages, receipts, search, forward, edit, delete, block, report, and notifications", async () => {
    const a = await createSyntheticUser("a");
    const b = await createSyntheticUser("b");
    const c = await createSyntheticUser("c");
    createdIds.push(a.id, b.id, c.id);

    await prisma.userEcosystemPrivacySetting.createMany({
      data: [
        { userId: a.id, messagingPolicy: "EVERYONE" },
        { userId: b.id, messagingPolicy: "EVERYONE" },
        { userId: c.id, messagingPolicy: "EVERYONE" },
      ],
    });

    const sent = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      body: `synthetic ping ${RUN}`,
      subject: "CeleMe synthetic",
    });
    assert.ok(sent.id);
    assert.ok(sent.threadId);

    const inboxB = await messageService.getInbox(b.id, 1, 20);
    assert.ok(inboxB.items.some((thread) => thread.threadId === sent.threadId));

    const reply = await messageService.send({
      senderId: b.id,
      recipientId: a.id,
      body: "synthetic reply",
      threadId: sent.threadId,
      replyToMessageId: sent.id,
    });
    assert.equal(reply.threadId, sent.threadId);

    await messageService.getThread(b.id, sent.threadId, 1, 50);
    const stored = await prisma.userMessage.findUnique({
      where: { id: sent.id },
      select: { isRead: true, deliveredAt: true },
    });
    assert.equal(stored?.isRead, true);
    assert.ok(stored?.deliveredAt);

    const edited = await messageService.editMessage(a.id, sent.id, `synthetic ping edited ${RUN}`);
    assert.ok(edited.editedAt);

    const search = await messageService.searchThreadMessages(a.id, sent.threadId, "edited", 10);
    assert.ok(search.some((item) => item.id === sent.id));

    const group = await messageService.createGroup(a.id, `synth group ${RUN}`, [b.id, c.id]);
    const groupMsg = await messageService.send({
      senderId: b.id,
      recipientId: a.id,
      body: `group ${RUN}`,
      threadId: `group:${group.id}`,
    });
    assert.equal(groupMsg.threadId, `group:${group.id}`);

    const forwarded = await messageService.forwardMessage(a.id, reply.id, `group:${group.id}`);
    assert.equal(forwarded.threadId, `group:${group.id}`);

    await messageService.softDeleteMessage(a.id, sent.id);
    const afterDelete = await messageService.getThread(a.id, sent.threadId, 1, 50);
    const deleted = afterDelete.items.find((item) => item.id === sent.id);
    assert.ok(!deleted || deleted.deletedAt || deleted.body === "");

    const notes = await prisma.notification.findMany({
      where: { userId: b.id, type: "message" },
      take: 5,
      orderBy: { createdAt: "desc" },
    });
    assert.ok(notes.length >= 1);

    await messageService.reportSafety({
      reporterUserId: b.id,
      targetUserId: a.id,
      threadId: sent.threadId,
      category: "spam",
      details: "synthetic report",
    });

    await messageService.blockUser(a.id, c.id, "synthetic block");
    await assert.rejects(
      () => messageService.send({ senderId: a.id, recipientId: c.id, body: "blocked" }),
      /cannot message/i
    );
    await messageService.unblockUser(a.id, c.id);

    const inboxAgain = await messageService.getInbox(b.id, 1, 20);
    const inboxDeviceTwo = await messageService.getInbox(b.id, 1, 20);
    assert.equal(inboxAgain.items.length, inboxDeviceTwo.items.length);

    const outbox = await prisma.ecosystemOutboxEvent.findMany({
      where: { recipientUserId: b.id, eventType: "celeme.message.created" },
      orderBy: { streamSeq: "desc" },
      take: 5,
    });
    assert.ok(outbox.length >= 1);
  });

  it("records call invite, reject, accept, signal, hangup, history, and missed-event recovery without claiming media", async () => {
    process.env.CELEME_CALLS_ENABLED = "true";
    process.env.CELEME_CALLS_FOUNDER_ACTIVATION = "APPROVED";
    const a = await createSyntheticUser("caller");
    const b = await createSyntheticUser("callee");
    createdIds.push(a.id, b.id);
    await prisma.userEcosystemPrivacySetting.createMany({
      data: [
        { userId: a.id, messagingPolicy: "EVERYONE" },
        { userId: b.id, messagingPolicy: "EVERYONE" },
      ],
    });
    const seed = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      body: `call seed ${RUN}`,
    });

    const ringing = await inviteCall({
      callerUserId: a.id,
      threadId: seed.threadId,
      calleeUserId: b.id,
      media: "audio",
    });
    assert.equal(ringing.status, "RINGING");
    assert.equal(ringing.mediaConnected, false);
    const pending = await listPendingIncomingCalls(b.id);
    assert.ok(pending.some((row) => row.id === ringing.id));

    const rejected = await rejectCall(b.id, ringing.id);
    assert.equal(rejected.status, "REJECTED");
    assert.equal(rejected.mediaConnected, false);

    const second = await inviteCall({
      callerUserId: a.id,
      threadId: seed.threadId,
      calleeUserId: b.id,
      media: "video",
    });
    const accepted = await acceptCall(b.id, second.id);
    assert.equal(accepted.status, "ACCEPTED");
    assert.equal(accepted.mediaConnected, false);
    const signaled = await signalCall({
      userId: a.id,
      callId: second.id,
      kind: "offer",
      payload: { type: "offer", sdp: "v=0 synthetic-offer-not-media" },
    });
    assert.equal(signaled.signaled, true);
    assert.equal(signaled.mediaConnected, false);
    const recovered = await listMissedCallEvents(b.id, 0, 50);
    assert.ok(recovered.some((row) => row.eventType === "celeme.call.signal"));
    assert.ok(recovered.every((row) => row.mediaConnected === false));

    const ended = await hangupCall(a.id, second.id);
    assert.equal(ended.status, "ENDED");
    assert.equal(ended.mediaConnected, false);
    const history = await listCallHistory(a.id, 1, 20);
    assert.ok(history.items.some((row) => row.id === second.id));
    assert.ok(history.items.every((row) => row.mediaConnected === false));
  });
});
