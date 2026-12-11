import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { celeYouCameraScanUrl } from "@/lib/digital-business-card/share-identity";
import {
  createDigitalCard,
  updateDigitalCard,
} from "@/services/digital-business-card/digital-business-card.service";
import { restoreDesignVersion, saveDesignVersion } from "@/services/digital-business-card/design-vault.service";
import {
  applyCeleCardAdminAction,
  grantManualEntitlement,
} from "@/services/digital-business-card/admin-command.service";
import {
  createCeleCardAccessCode,
  unlockCeleCardWithCode,
} from "@/services/digital-business-card/celecard-access.service";
import {
  applyConciergeAdminAction,
  createConciergeOrder,
} from "@/services/digital-business-card/concierge.service";
import { createProductionOrderWithJobs } from "@/services/celeyou-production/batch.service";
import { messageService } from "@/services/messages/message.service";

const isolated = (process.env.DATABASE_URL ?? "").includes("/tmp/sprint02-accept.db");
const stamp = randomUUID().slice(0, 8);

describe(
  "sprint 02 CeleYou identity and CeleMe two-account",
  { skip: isolated ? false : "requires /tmp/sprint02-accept.db" },
  () => {
    const ownerId = `s02-owner-${stamp}`;
    const adminId = `s02-admin-${stamp}`;
    const peerId = `s02-peer-${stamp}`;
    const strangerId = `s02-stranger-${stamp}`;
    let cardId = "";

    after(async () => {
      const userIds = [ownerId, adminId, peerId, strangerId];
      if (cardId) {
        await prisma.productionJob.deleteMany({ where: { digitalCardId: cardId } });
        await prisma.physicalCard.deleteMany({ where: { digitalCardId: cardId } });
        await prisma.productionOrder.deleteMany({ where: { customerUserId: { in: userIds } } });
        await prisma.smartCardConciergeOrder.deleteMany({ where: { customerUserId: ownerId } });
        await prisma.smartCardAccessCode.deleteMany({ where: { cardId } });
        await prisma.smartCardDesignVersion.deleteMany({ where: { cardId } });
        await prisma.smartCardNfcDevice.deleteMany({ where: { cardId } });
        await prisma.digitalBusinessCard.deleteMany({ where: { id: cardId } });
      }
      await prisma.userMessage.deleteMany({
        where: { OR: [{ senderId: { in: userIds } }, { recipientId: { in: userIds } }] },
      });
      await prisma.celeMeThreadReadState.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.celeMeUserBlock.deleteMany({
        where: { OR: [{ blockerUserId: { in: userIds } }, { blockedUserId: { in: userIds } }] },
      });
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.ecosystemOutboxEvent.deleteMany({ where: { recipientUserId: { in: userIds } } });
      await prisma.productionAuditEvent.deleteMany({ where: { operatorUserId: { in: userIds } } });
      await prisma.smartCardEntitlementGrant.deleteMany({ where: { grantedByUserId: { in: userIds } } });
      await prisma.celeYouUsernameRecord.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      await prisma.$disconnect();
    });

    it("keeps the public URL, slug, and QR token through design, renewal, and admin controls", async () => {
      const now = new Date();
      await prisma.user.create({
        data: { id: ownerId, name: "Sprint Owner", email: `${ownerId}@celeventic.test`, role: "ORGANIZER", updatedAt: now },
      });
      await prisma.user.create({
        data: { id: adminId, name: "Sprint Admin", email: `${adminId}@celeventic.test`, role: "SUPER_ADMIN", updatedAt: now },
      });
      const card = await createDigitalCard(ownerId, {
        displayName: "Ama Serwaa",
        email: "ama@celeventic.test",
        phone: "+233200000000",
        socials: { instagram: "ama" },
        avatarUrl: "/uploads/sprint02-ama.jpg",
        isPublished: true,
      });
      cardId = card.id;
      const slug = card.slug;
      const publicToken = card.publicToken;
      const qrBefore = celeYouCameraScanUrl(publicToken, "https://www.celeventic.com");
      console.info(
        "SPRINT02_IDENTITY",
        JSON.stringify({ slug, publicUrl: `/u/${slug}`, publicToken, qr: qrBefore })
      );
      const nfc = await prisma.smartCardNfcDevice.findFirst({ where: { cardId: card.id, status: "ACTIVE" } });
      const nfcToken = nfc?.publicToken ?? null;

      const edited = await updateDigitalCard(ownerId, card.id, {
        displayName: "Ama Serwaa",
        bio: "Host",
        themeId: "midnight-executive",
        socials: { instagram: "ama", website: "https://ama.example" },
      });
      assert.ok(edited);
      assert.equal(edited?.slug, slug);
      assert.equal(edited?.publicToken, publicToken);
      assert.equal(edited?.themeId, "midnight-executive");

      const saved = await saveDesignVersion(ownerId, card.id, "Midnight");
      assert.ok(saved);
      const original = await prisma.smartCardDesignVersion.findFirst({
        where: { cardId: card.id, label: "Original design" },
      });
      assert.ok(original);
      const restored = await restoreDesignVersion(ownerId, card.id, original!.id);
      assert.equal(restored?.slugUnchanged, true);
      assert.equal(restored?.tokenUnchanged, true);

      const granted = await grantManualEntitlement(
        { id: adminId, role: "SUPER_ADMIN" },
        { cardId: card.id, kind: "complimentary", planId: "monthly", reason: "Sprint 02 isolated renewal check" }
      );
      assert.equal(granted.subscriptionStatus, "ACTIVE");
      assert.equal(granted.slug, slug);
      assert.equal(granted.publicToken, publicToken);

      await createCeleCardAccessCode({
        cardId: card.id,
        label: "Phone",
        code: "2468",
        itemKeys: ["phone"],
      });
      const wrong = await unlockCeleCardWithCode(card.id, "0000");
      assert.equal(wrong.ok, false);
      const opened = await unlockCeleCardWithCode(card.id, "2468", [], "phone");
      assert.equal(opened.ok, true);

      const deactivated = await applyCeleCardAdminAction(
        { id: adminId, role: "SUPER_ADMIN" },
        { action: "deactivate", cardId: card.id, reason: "Sprint 02 isolated deactivation" }
      );
      assert.ok(deactivated.adminDeactivatedAt);
      assert.equal(deactivated.slug, slug);
      const reactivated = await applyCeleCardAdminAction(
        { id: adminId, role: "SUPER_ADMIN" },
        { action: "reactivate", cardId: card.id, reason: "Sprint 02 isolated reactivation" }
      );
      assert.equal(reactivated.adminDeactivatedAt, null);
      assert.equal(reactivated.slug, slug);
      assert.equal(reactivated.publicToken, publicToken);

      const finalCard = await prisma.digitalBusinessCard.findUniqueOrThrow({ where: { id: card.id } });
      const nfcAfter = await prisma.smartCardNfcDevice.findFirst({ where: { cardId: card.id, status: "ACTIVE" } });
      assert.equal(finalCard.slug, slug);
      assert.equal(finalCard.publicToken, publicToken);
      assert.equal(`/u/${finalCard.slug}`, `/u/${slug}`);
      assert.equal(celeYouCameraScanUrl(finalCard.publicToken, "https://www.celeventic.com"), qrBefore);
      assert.equal(nfcAfter?.publicToken ?? null, nfcToken);
    });

    it("sends, reads, pages, blocks, and isolates two accounts", async () => {
      const now = new Date();
      await prisma.user.create({
        data: { id: peerId, name: "Sprint Peer", email: `${peerId}@celeventic.test`, updatedAt: now },
      });
      await prisma.user.create({
        data: { id: strangerId, name: "Sprint Stranger", email: `${strangerId}@celeventic.test`, updatedAt: now },
      });
      const first = await messageService.send({ senderId: ownerId, recipientId: peerId, body: "hello from owner" });
      const second = await messageService.send({
        senderId: ownerId,
        recipientId: peerId,
        body: "second line",
        threadId: first.threadId,
      });
      assert.equal(second.threadId, first.threadId);

      const beforeRead = await messageService.getInbox(peerId, 1, 20);
      const inboxRow = beforeRead.items.find((item) => item.threadId === first.threadId);
      assert.ok(inboxRow);
      assert.ok(inboxRow.unread >= 1);

      const page = await messageService.getThread(peerId, first.threadId, 1, 1);
      assert.equal(page.items.length, 1);
      assert.ok(page.total >= 2);
      const read = await prisma.userMessage.findUniqueOrThrow({ where: { id: first.id } });
      assert.equal(read.isRead, true);

      await assert.rejects(
        () => messageService.getThread(strangerId, first.threadId, 1, 20),
        /cannot open this conversation/
      );

      await messageService.blockUser(peerId, ownerId, "sprint");
      await assert.rejects(
        () => messageService.send({ senderId: ownerId, recipientId: peerId, body: "blocked", threadId: first.threadId }),
        /cannot message/i
      );
      await messageService.unblockUser(peerId, ownerId);
      const after = await messageService.send({
        senderId: ownerId,
        recipientId: peerId,
        body: "after unblock",
        threadId: first.threadId,
      });
      assert.equal(after.threadId, first.threadId);
    });

    it("orders a physical card and queues manufacturing without a live charge or a new QR token", async () => {
      const before = await prisma.digitalBusinessCard.findUniqueOrThrow({ where: { id: cardId } });
      const order = await createConciergeOrder({
        customerUserId: ownerId,
        customerEmail: `${ownerId}@celeventic.test`,
        customerName: "Sprint Owner",
        displayName: "Ama Serwaa",
        brief: "Isolated sprint order for a printed CeleYou card. No payment provider.",
        includeSubscription: false,
      });
      assert.equal(order.paymentId ?? null, null);
      const waived = await applyConciergeAdminAction(
        { id: adminId, role: "SUPER_ADMIN" },
        { orderId: order.id, action: "waive", reason: "Isolated sprint fee waiver" }
      );
      assert.ok("status" in waived && "paymentId" in waived, "waive returns the concierge order");
      assert.notEqual(waived.status, "PAID");
      const manufacturing = await createProductionOrderWithJobs({
        sourceType: "CONCIERGE",
        customerName: "Sprint Owner",
        customerEmail: `${ownerId}@celeventic.test`,
        customerUserId: ownerId,
        digitalCardIds: [cardId],
        actorUserId: adminId,
        notes: "Isolated sprint manufacturing queue",
      });
      const after = await prisma.digitalBusinessCard.findUniqueOrThrow({ where: { id: cardId } });
      assert.equal(after.publicToken, before.publicToken);
      assert.equal(after.slug, before.slug);
      assert.equal(order.paymentId ?? null, null);
      assert.equal(waived.paymentId ?? null, null);
      assert.notEqual(waived.status, "PAID");
      assert.equal(manufacturing.order.status, "QUEUED");
      assert.equal(manufacturing.jobs[0]?.status, "QUEUED");
      const physical = await prisma.physicalCard.findFirst({
        where: { digitalCardId: cardId, productionOrderId: manufacturing.order.id },
      });
      assert.equal(physical?.encodingStatus, "NOT_STARTED");
      console.info(
        "SPRINT02_CARD",
        JSON.stringify({
          waivedStatus: waived.status,
          paymentId: null,
          orderStatus: manufacturing.order.status,
          jobStatus: manufacturing.jobs[0]?.status ?? null,
          encodingStatus: physical?.encodingStatus ?? null,
        })
      );
    });
  }
);
