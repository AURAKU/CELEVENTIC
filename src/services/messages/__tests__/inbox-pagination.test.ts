import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";

const RUN = randomUUID().slice(0, 8);

async function createSyntheticUser(label: string) {
  return prisma.user.create({
    data: {
      email: `celeme-inbox-${label}-${RUN}@example.test`,
      name: `CeleMe inbox ${label} ${RUN}`,
      username: `celeme_inbox_${label}_${RUN}`,
    },
    select: { id: true, name: true },
  });
}

describe("CeleMe inbox database pagination", () => {
  const createdIds: string[] = [];

  after(async () => {
    if (createdIds.length === 0) return;
    await prisma.userMessage.deleteMany({
      where: { OR: [{ senderId: { in: createdIds } }, { recipientId: { in: createdIds } }] },
    }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: createdIds } } }).catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
  });

  it("keeps older conversations visible after more than 500 recent messages", async () => {
    const owner = await createSyntheticUser("owner");
    createdIds.push(owner.id);
    const peers = [];
    for (let i = 0; i < 24; i += 1) {
      const peer = await createSyntheticUser(`peer${i}`);
      createdIds.push(peer.id);
      peers.push(peer);
    }

    const olderThreadIds: string[] = [];
    for (const peer of peers) {
      const threadId = `direct:inbox-${RUN}-${peer.id}`;
      olderThreadIds.push(threadId);
      await prisma.userMessage.create({
        data: {
          senderId: peer.id,
          recipientId: owner.id,
          threadId,
          body: `older conversation ${peer.name}`,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      });
    }

    const noisyPeer = peers[0]!;
    const noisyThread = olderThreadIds[0]!;
    const recent = [];
    for (let i = 0; i < 520; i += 1) {
      recent.push({
        senderId: noisyPeer.id,
        recipientId: owner.id,
        threadId: noisyThread,
        body: `recent flood ${i}`,
        createdAt: new Date(Date.UTC(2026, 11, 18, 12, 0, i)),
      });
    }
    await prisma.userMessage.createMany({ data: recent });

    const started = Date.now();
    const firstPage = await messageService.getInbox(owner.id, 1, 12);
    const secondPage = await messageService.getInbox(owner.id, 2, 12);
    const elapsedMs = Date.now() - started;
    const listed = new Set([...firstPage.items, ...secondPage.items].map((row) => row.threadId));

    assert.equal(firstPage.total, 24);
    assert.equal(firstPage.items.length, 12);
    assert.equal(secondPage.items.length, 12);
    for (const threadId of olderThreadIds) {
      assert.equal(listed.has(threadId), true, `missing ${threadId}`);
    }
    assert.equal(firstPage.items[0]?.threadId, noisyThread);
    assert.ok(elapsedMs < 5000, `inbox paging took ${elapsedMs}ms`);
  });

  it("searches only conversations the actor belongs to", async () => {
    const owner = await createSyntheticUser("search-owner");
    const peer = await createSyntheticUser("search-peer");
    const stranger = await createSyntheticUser("search-stranger");
    createdIds.push(owner.id, peer.id, stranger.id);

    await prisma.userMessage.create({
      data: {
        senderId: peer.id,
        recipientId: owner.id,
        threadId: `direct:search-${RUN}`,
        body: `unique-orchid-${RUN}`,
      },
    });
    await prisma.userMessage.create({
      data: {
        senderId: stranger.id,
        recipientId: peer.id,
        threadId: `direct:foreign-${RUN}`,
        body: `unique-orchid-${RUN}`,
      },
    });

    const found = await messageService.getInbox(owner.id, 1, 20, `unique-orchid-${RUN}`);
    assert.equal(found.total, 1);
    assert.equal(found.items[0]?.threadId, `direct:search-${RUN}`);
  });
});
