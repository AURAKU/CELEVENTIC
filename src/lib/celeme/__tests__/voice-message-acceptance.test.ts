import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { messageService } from "@/services/messages/message.service";
import { notificationService } from "@/services/notifications/notification.service";

const RUN = randomUUID().slice(0, 8);

async function createSyntheticUser(label: string) {
  return prisma.user.create({
    data: {
      email: `celeme-voice-${label}-${RUN}@example.test`,
      name: `CeleMe voice ${label}`,
      username: `celeme_voice_${label}_${RUN}`,
    },
    select: { id: true },
  });
}

describe("CeleMe voice-message service acceptance", () => {
  const createdIds: string[] = [];
  const assetIds: string[] = [];

  after(async () => {
    if (assetIds.length > 0) {
      await prisma.privateMediaAsset.deleteMany({ where: { id: { in: assetIds } } }).catch(() => undefined);
    }
    if (createdIds.length > 0) {
      await prisma.celeMeMessageReaction.deleteMany({ where: { userId: { in: createdIds } } }).catch(() => undefined);
      await prisma.celeMeGroupMember.deleteMany({ where: { userId: { in: createdIds } } }).catch(() => undefined);
      await prisma.celeMeGroup.deleteMany({ where: { createdById: { in: createdIds } } }).catch(() => undefined);
      await prisma.userMessage.deleteMany({
        where: { OR: [{ senderId: { in: createdIds } }, { recipientId: { in: createdIds } }] },
      }).catch(() => undefined);
      await prisma.ecosystemOutboxEvent.deleteMany({
        where: { recipientUserId: { in: createdIds } },
      }).catch(() => undefined);
      await prisma.notification.deleteMany({ where: { userId: { in: createdIds } } }).catch(() => undefined);
      await prisma.userEcosystemPrivacySetting.deleteMany({ where: { userId: { in: createdIds } } }).catch(() => undefined);
      await prisma.user.deleteMany({ where: { id: { in: createdIds } } }).catch(() => undefined);
    }
    await prisma.$disconnect().catch(() => undefined);
    await redis?.quit().catch(() => undefined);
  });

  it("persists a voice message for the recipient, rejects outsiders, and retires deleted audio", async () => {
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

    const asset = await prisma.privateMediaAsset.create({
      data: {
        ownerUserId: a.id,
        domain: "messaging",
        resourceType: "celeme_message",
        resourceId: "pending",
        storageKey: `test/voice-${RUN}.webm`,
        mimeType: "audio/webm",
        sizeBytes: 2048,
        sha256: "b".repeat(64),
        scanStatus: "CLEAN",
      },
    });
    assetIds.push(asset.id);

    const nonce = `voice-${RUN}-nonce`;
    const sent = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      body: "Voice message · 4s",
      attachmentId: asset.id,
      clientMessageId: nonce,
    });
    assert.ok(sent.id);
    assert.equal(sent.attachmentId, asset.id);

    const retried = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      body: "Voice message · 4s",
      attachmentId: asset.id,
      clientMessageId: nonce,
      threadId: sent.threadId,
    });
    assert.equal(retried.id, sent.id);

    const storedCount = await prisma.userMessage.count({
      where: { senderId: a.id, threadId: sent.threadId, attachmentId: asset.id, deletedAt: null },
    });
    assert.equal(storedCount, 1);

    const threadB = await messageService.getThread(b.id, sent.threadId, 1, 20);
    const received = threadB.items.find((item) => item.id === sent.id);
    assert.ok(received);
    assert.equal(received?.attachmentId, asset.id);
    assert.equal(received?.attachmentMimeType, "audio/webm");

    const recipientAccess = await messageService.assertAttachmentAccess(b.id, asset.id);
    assert.equal(recipientAccess.allowed, true);
    const outsiderAccess = await messageService.assertAttachmentAccess(c.id, asset.id);
    assert.equal(outsiderAccess.allowed, false);

    const reply = await messageService.send({
      senderId: b.id,
      recipientId: a.id,
      body: "voice reply",
      threadId: sent.threadId,
      replyToMessageId: sent.id,
    });
    assert.equal(reply.replyToMessageId, sent.id);

    const forwarded = await messageService.forwardMessage(b.id, sent.id, sent.threadId);
    assert.equal(forwarded.attachmentId, asset.id);
    assert.equal(forwarded.forwardedFromMessageId, sent.id);

    await messageService.reactToMessage(b.id, sent.id, "👍");
    const reacted = await prisma.celeMeMessageReaction.findFirst({
      where: { messageId: sent.id, userId: b.id, emoji: "👍" },
    });
    assert.ok(reacted);

    await messageService.reactToMessage(b.id, sent.id, "⭐");
    const starred = await prisma.celeMeMessageReaction.findFirst({
      where: { messageId: sent.id, userId: b.id, emoji: "⭐" },
    });
    assert.ok(starred);

    await messageService.reactToMessage(b.id, sent.id, "📌");
    const pinned = await prisma.celeMeMessageReaction.findFirst({
      where: { messageId: sent.id, userId: b.id, emoji: "📌" },
    });
    assert.ok(pinned);
    const outsiderPin = prisma.celeMeMessageReaction.findFirst({
      where: { messageId: sent.id, userId: c.id, emoji: "📌" },
    });
    await assert.rejects(() => messageService.reactToMessage(c.id, sent.id, "📌"), /Message not found/);
    assert.equal(await outsiderPin, null);

    const search = await messageService.searchThreadMessages(b.id, sent.threadId, "Voice", 10);
    assert.ok(search.some((item) => item.id === sent.id));

    const listed = await notificationService.listForUser(b.id, 1, 20);
    assert.ok(listed.items.some((item) => /Voice message/.test(item.message)));
    const storedCallNotice = await prisma.notification.create({
      data: {
        userId: b.id,
        title: "Incoming call",
        message: "celeme.call.invite",
        type: "call",
      },
    });
    const createdCallNotice = await notificationService.notify(b.id, {
      title: "Missed call",
      message: "celeme.call.invite",
      type: "call",
    });
    assert.equal(createdCallNotice, null);
    const afterCallHide = await notificationService.listForUser(b.id, 1, 20);
    assert.equal(
      afterCallHide.items.some((item) => item.title === "Incoming call" || item.title === "Missed call"),
      false
    );
    assert.ok(afterCallHide.items.some((item) => /Voice message/.test(item.message)));
    assert.equal(await notificationService.getForUser(b.id, storedCallNotice.id), null);
    const markedHidden = await notificationService.markRead(b.id, storedCallNotice.id);
    assert.equal(markedHidden.count, 0);
    const deletedHidden = await notificationService.deleteOne(b.id, storedCallNotice.id);
    assert.equal(deletedHidden.count, 0);
    const storedCall = await prisma.notification.findUnique({ where: { id: storedCallNotice.id } });
    assert.equal(storedCall?.title, "Incoming call");
    await notificationService.markAllRead(b.id);
    const afterMarkAll = await prisma.notification.findUnique({ where: { id: storedCallNotice.id } });
    assert.equal(afterMarkAll?.isRead, false);
    await notificationService.clearAll(b.id);
    const afterClear = await prisma.notification.findUnique({ where: { id: storedCallNotice.id } });
    assert.equal(afterClear?.title, "Incoming call");
    const authorized = await messageService.searchAuthorizedMessages(b.id, "Voice", 5);
    assert.ok(authorized.some((item) => item.id === sent.id));
    const outsiderSearch = await messageService.searchAuthorizedMessages(c.id, "Voice", 5);
    assert.equal(outsiderSearch.some((item) => item.id === sent.id), false);

    const group = await messageService.createGroup(a.id, `voice group ${RUN}`, [b.id, c.id]);
    const groupAsset = await prisma.privateMediaAsset.create({
      data: {
        ownerUserId: a.id,
        domain: "messaging",
        resourceType: "celeme_message",
        resourceId: "pending",
        storageKey: `test/voice-group-${RUN}.webm`,
        mimeType: "audio/webm",
        sizeBytes: 2048,
        sha256: "c".repeat(64),
        scanStatus: "CLEAN",
      },
    });
    assetIds.push(groupAsset.id);
    const groupSent = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      threadId: `group:${group.id}`,
      body: "Voice message · 5s",
      attachmentId: groupAsset.id,
    });
    const groupMemberSearch = await messageService.searchAuthorizedMessages(c.id, "Voice", 5);
    assert.ok(groupMemberSearch.some((item) => item.id === groupSent.id));

    await messageService.softDeleteMessage(b.id, forwarded.id);
    const afterForwardDelete = await prisma.privateMediaAsset.findUnique({
      where: { id: asset.id },
      select: { deletedAt: true },
    });
    assert.equal(afterForwardDelete?.deletedAt, null);

    await messageService.softDeleteMessage(a.id, sent.id);
    const afterOriginalDelete = await prisma.privateMediaAsset.findUnique({
      where: { id: asset.id },
      select: { deletedAt: true },
    });
    assert.ok(afterOriginalDelete?.deletedAt);
    const deniedAfterDelete = await messageService.assertAttachmentAccess(b.id, asset.id);
    assert.equal(deniedAfterDelete.allowed, false);
    const afterDeleteSearch = await messageService.searchAuthorizedMessages(b.id, "Voice message · 4s", 5);
    assert.equal(afterDeleteSearch.some((item) => item.id === sent.id), false);
  });
});
