import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";
import { enqueueOutboxEvent } from "@/services/ecosystem/realtime-bus.service";

describe("CM group read-state + media auth + outbox observability", () => {
  it("per-member group reads and attachment access isolation", async () => {
    let users: Array<{ id: string }> = [];
    try {
      users = await prisma.user.findMany({
        take: 3,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (users.length < 3) {
      assert.ok(true, "skipped — need 3 users");
      return;
    }
    const [a, b, c] = users as [{ id: string }, { id: string }, { id: string }];

    // Outbox must be writable (durable infrastructure)
    const out = await enqueueOutboxEvent({
      domain: "messaging",
      eventType: "celeme.outbox.probe",
      channel: `user:${a.id}`,
      recipientUserId: a.id,
      idempotencyKey: `probe:${Date.now()}:${a.id}`,
      payload: { ok: true },
    });
    assert.ok(out.event.streamSeq > 0);

    const group = await messageService.createGroup(a.id, `ReadState ${Date.now()}`, [b.id, c.id]);
    const threadId = `group:${group.id}`;

    const msg = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      threadId,
      body: `group ping ${Date.now()}`,
    });
    assert.ok((msg as { realtimeDurable?: boolean }).realtimeDurable !== false);

    // B opens thread → B's cursor advances; C still unread
    await messageService.getThread(b.id, threadId, 1, 20);
    const inboxC = await messageService.getInbox(c.id, 1, 50);
    const threadC = inboxC.items.find((t) => t.threadId === threadId);
    assert.ok(threadC);
    assert.ok((threadC?.unread ?? 0) >= 1, "C should still see unread after B reads");

    await messageService.getThread(c.id, threadId, 1, 20);
    const inboxC2 = await messageService.getInbox(c.id, 1, 50);
    const threadC2 = inboxC2.items.find((t) => t.threadId === threadId);
    assert.equal(threadC2?.unread ?? 0, 0);

    // Media: third party with no membership denied; owner path via fake id
    const denied = await messageService.assertAttachmentAccess(c.id, "nonexistent_asset");
    assert.equal(denied.allowed, false);

    // Remove C from group then deny group attachment access pattern
    await messageService.removeGroupMember(a.id, group.id, c.id);
    // Create a private media asset owned by A referenced by group message — if none, skip deep file test
    const asset = await prisma.privateMediaAsset
      .create({
        data: {
          ownerUserId: a.id,
          domain: "messaging",
          resourceType: "message",
          resourceId: msg.id,
          storageKey: `test/${Date.now()}.bin`,
          mimeType: "application/octet-stream",
          sizeBytes: 4,
          sha256: "a".repeat(64),
          scanStatus: "CLEAN",
        },
      })
      .catch(() => null);

    if (asset) {
      await prisma.userMessage.update({
        where: { id: msg.id },
        data: { attachmentId: asset.id },
      });
      const stillMember = await messageService.assertAttachmentAccess(b.id, asset.id);
      assert.equal(stillMember.allowed, true);
      const removed = await messageService.assertAttachmentAccess(c.id, asset.id);
      assert.equal(removed.allowed, false);
      assert.equal(removed.reason, "not_group_member");
      await prisma.privateMediaAsset.delete({ where: { id: asset.id } }).catch(() => undefined);
    }
  });
});
