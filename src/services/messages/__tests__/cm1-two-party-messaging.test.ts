import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";

/**
 * Core CeleMe acceptance between two real user rows (local/dev DB).
 * Skips cleanly when fewer than two users exist — does not invent accounts.
 */
describe("CM core — two-party messaging acceptance", () => {
  it("sends, lists, replies, reacts, prefs between two users when available", async () => {
    let users: Array<{ id: string; name: string | null }> = [];
    try {
      users = await prisma.user.findMany({
        take: 2,
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true },
      });
    } catch {
      assert.ok(true, "skipped — DATABASE_URL unavailable in this runner");
      return;
    }
    if (users.length < 2) {
      assert.ok(true, "skipped — need ≥2 users in DATABASE_URL for dual-account acceptance");
      return;
    }

    const [a, b] = users;
    const sent = await messageService.send({
      senderId: a.id,
      recipientId: b.id,
      body: `CM acceptance ping ${Date.now()}`,
      subject: "CeleMe acceptance",
    });
    assert.ok(sent.id);
    assert.ok(sent.threadId);

    const inboxB = await messageService.getInbox(b.id, 1, 20);
    assert.ok(inboxB.items.some((t) => t.threadId === sent.threadId));

    const reply = await messageService.send({
      senderId: b.id,
      recipientId: a.id,
      body: "CM acceptance reply",
      threadId: sent.threadId,
      replyToMessageId: sent.id,
    });
    assert.equal(reply.threadId, sent.threadId);
    assert.equal(reply.replyToMessageId, sent.id);

    const react = await messageService.reactToMessage(a.id, reply.id, "👍");
    assert.equal(react.messageId, reply.id);

    await messageService.setThreadPreference(a.id, sent.threadId, {
      pinned: true,
      muted: false,
      archived: false,
    });

    const thread = await messageService.getThread(a.id, sent.threadId, 1, 50);
    assert.ok(thread.items.length >= 2);
    assert.ok(thread.items.some((m) => m.replyToMessageId === sent.id));
    assert.ok(
      thread.items.some((m) => (m.reactions ?? []).some((r) => r.emoji === "👍"))
    );
  });
});
