import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { notificationService } from "@/services/notifications/notification.service";

export interface SendMessageInput {
  senderId: string;
  recipientId: string;
  body: string;
  subject?: string;
  threadId?: string;
  leadId?: string;
  attachmentId?: string;
}

export class MessageService {
  async isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
    const row = await prisma.celeMeUserBlock.findFirst({
      where: {
        OR: [
          { blockerUserId: userA, blockedUserId: userB },
          { blockerUserId: userB, blockedUserId: userA },
        ],
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  async send(input: SendMessageInput) {
    if (await this.isBlockedEitherWay(input.senderId, input.recipientId)) {
      throw new Error("You cannot message this person.");
    }

    const privacy = await prisma.userEcosystemPrivacySetting
      .findUnique({ where: { userId: input.recipientId } })
      .catch(() => null);
    if (privacy?.messagingPolicy === "NOBODY" && !input.leadId) {
      throw new Error("This person is not accepting messages.");
    }

    const threadId =
      input.threadId ??
      (input.leadId ? `lead:${input.leadId}` : `direct:${randomUUID()}`);

    if (input.attachmentId) {
      const asset = await prisma.privateMediaAsset.findUnique({
        where: { id: input.attachmentId },
        select: { id: true, ownerUserId: true, deletedAt: true, domain: true },
      });
      if (!asset || asset.deletedAt || asset.ownerUserId !== input.senderId || asset.domain !== "messaging") {
        throw new Error("Invalid or unauthorized attachment");
      }
    }

    const message = await prisma.userMessage.create({
      data: {
        senderId: input.senderId,
        recipientId: input.recipientId,
        subject: input.subject,
        body: input.body,
        threadId,
        leadId: input.leadId,
        attachmentId: input.attachmentId,
      },
      include: {
        sender: { select: { id: true, name: true, role: true } },
        recipient: { select: { id: true, name: true, role: true } },
      },
    });

    const link = input.leadId
      ? `/dashboard/messages?thread=${encodeURIComponent(threadId)}`
      : `/dashboard/messages?thread=${encodeURIComponent(threadId)}`;

    await notificationService.notify(input.recipientId, {
      title: input.subject ?? `Message from ${message.sender.name}`,
      message: input.body.slice(0, 200),
      type: "message",
      link,
    });

    return message;
  }

  async getInbox(userId: string, page = 1, limit = 20, searchQuery?: string) {
    const take = Math.min(100, Math.max(1, limit));
    const safePage = Math.max(1, page);
    const q = searchQuery?.trim().toLowerCase() ?? "";

    // Pull a bounded recent window, collapse to threads, then page the thread list.
    const messages = await prisma.userMessage.findMany({
      where: { OR: [{ senderId: userId }, { recipientId: userId }] },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: {
        sender: { select: { id: true, name: true, role: true } },
        recipient: { select: { id: true, name: true, role: true } },
        lead: {
          select: {
            id: true,
            vendor: { select: { businessName: true, slug: true } },
          },
        },
      },
    });

    const threads = new Map<
      string,
      {
        threadId: string;
        leadId: string | null;
        subject: string | null;
        lastMessage: string;
        lastAt: string;
        unread: number;
        otherParty: { id: string; name: string; role: string };
        vendorName?: string;
      }
    >();

    for (const m of messages) {
      const existing = threads.get(m.threadId);
      const isRecipient = m.recipientId === userId;
      const other = isRecipient ? m.sender : m.recipient;
      const unreadAdd = isRecipient && !m.isRead ? 1 : 0;

      if (!existing) {
        threads.set(m.threadId, {
          threadId: m.threadId,
          leadId: m.leadId,
          subject: m.subject ?? m.lead?.vendor?.businessName ?? null,
          lastMessage: m.body,
          lastAt: m.createdAt.toISOString(),
          unread: unreadAdd,
          otherParty: other,
          vendorName: m.lead?.vendor?.businessName,
        });
      } else if (unreadAdd) {
        existing.unread += unreadAdd;
      }
    }

    let all = Array.from(threads.values()).sort(
      (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()
    );

    if (q) {
      all = all.filter((t) => {
        const hay = [
          t.subject,
          t.lastMessage,
          t.otherParty.name,
          t.vendorName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }

    const total = all.length;
    const pages = Math.max(1, Math.ceil(total / take));
    const skip = (safePage - 1) * take;
    return {
      items: all.slice(skip, skip + take),
      total,
      page: safePage,
      limit: take,
      pages,
      hasMore: safePage < pages,
    };
  }

  /**
   * Permission-aware CeleMe discovery via published CeleYou cards.
   * Never returns email/phone. Honours discoverableInSearch + block lists.
   */
  async discoverPeople(actorId: string, rawQuery: string, limit = 12) {
    const q = rawQuery.trim();
    if (q.length < 2) return [];

    const blocked = await prisma.celeMeUserBlock.findMany({
      where: {
        OR: [{ blockerUserId: actorId }, { blockedUserId: actorId }],
      },
      select: { blockerUserId: true, blockedUserId: true },
    });
    const blockedIds = new Set<string>();
    for (const row of blocked) {
      if (row.blockerUserId === actorId) blockedIds.add(row.blockedUserId);
      if (row.blockedUserId === actorId) blockedIds.add(row.blockerUserId);
    }

    const cards = await prisma.digitalBusinessCard.findMany({
      where: {
        deletedAt: null,
        isPublished: true,
        adminSuspendedAt: null,
        userId: { not: actorId },
        OR: [
          { displayName: { contains: q } },
          { slug: { contains: q } },
          { title: { contains: q } },
          { company: { contains: q } },
        ],
      },
      take: Math.min(30, Math.max(1, limit * 2)),
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        slug: true,
        displayName: true,
        title: true,
        company: true,
        userId: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            ecosystemPrivacySetting: {
              select: {
                discoverableInSearch: true,
                messagingPolicy: true,
                allowPublicProfileMessage: true,
              },
            },
          },
        },
      },
    });

    return cards
      .filter((card) => {
        if (blockedIds.has(card.userId)) return false;
        const privacy = card.user.ecosystemPrivacySetting;
        if (privacy && privacy.discoverableInSearch === false) return false;
        if (privacy?.messagingPolicy === "NOBODY") return false;
        return true;
      })
      .slice(0, limit)
      .map((card) => ({
        userId: card.userId,
        displayName: card.displayName || card.user.name,
        handle: card.user.username || card.slug,
        title: card.title,
        company: card.company,
        profileUrl: `/u/${card.slug}`,
        messagingPolicy:
          card.user.ecosystemPrivacySetting?.messagingPolicy ?? "MESSAGE_REQUESTS",
      }));
  }

  async blockUser(blockerUserId: string, blockedUserId: string, reason?: string) {
    if (blockerUserId === blockedUserId) throw new Error("Cannot block yourself");
    await prisma.celeMeUserBlock.upsert({
      where: {
        blockerUserId_blockedUserId: { blockerUserId, blockedUserId },
      },
      create: { blockerUserId, blockedUserId, reason },
      update: { reason },
    });
    return { ok: true as const };
  }

  async reportSafety(input: {
    reporterUserId: string;
    targetUserId?: string;
    threadId?: string;
    messageId?: string;
    category: string;
    details?: string;
  }) {
    const report = await prisma.celeMeSafetyReport.create({
      data: {
        reporterUserId: input.reporterUserId,
        targetUserId: input.targetUserId,
        threadId: input.threadId,
        messageId: input.messageId,
        category: input.category,
        details: input.details?.slice(0, 2000),
        status: "OPEN",
      },
    });
    return report;
  }

  /**
   * Contacts sourced from CeleYou SmartCard connections that have a signed-in visitor.
   * Never returns email/phone to the client — only display names + user ids for messaging.
   */
  async listMessagableContacts(actorId: string, limit = 40) {
    const ownedCards = await prisma.digitalBusinessCard.findMany({
      where: { userId: actorId, deletedAt: null },
      select: { id: true },
      take: 20,
    });
    const cardIds = ownedCards.map((c) => c.id);
    if (cardIds.length === 0) return [];

    const connections = await prisma.smartCardConnection.findMany({
      where: {
        cardId: { in: cardIds },
        visitorUserId: { not: null },
      },
      orderBy: { updatedAt: "desc" },
      take: Math.min(80, Math.max(1, limit * 2)),
      select: {
        id: true,
        visitorUserId: true,
        visitorName: true,
        visitorCompany: true,
        visitorTitle: true,
        visitorCard: { select: { slug: true, displayName: true } },
      },
    });

    const blocked = await prisma.celeMeUserBlock.findMany({
      where: { OR: [{ blockerUserId: actorId }, { blockedUserId: actorId }] },
      select: { blockerUserId: true, blockedUserId: true },
    });
    const blockedIds = new Set<string>();
    for (const row of blocked) {
      if (row.blockerUserId === actorId) blockedIds.add(row.blockedUserId);
      if (row.blockedUserId === actorId) blockedIds.add(row.blockerUserId);
    }

    const seen = new Set<string>();
    const out: Array<{
      userId: string;
      displayName: string;
      handle: string | null;
      title: string | null;
      company: string | null;
      connectionId: string;
    }> = [];

    for (const c of connections) {
      const userId = c.visitorUserId;
      if (!userId || userId === actorId || blockedIds.has(userId) || seen.has(userId)) continue;
      seen.add(userId);
      out.push({
        userId,
        displayName: c.visitorCard?.displayName || c.visitorName || "Contact",
        handle: c.visitorCard?.slug ?? null,
        title: c.visitorTitle,
        company: c.visitorCompany,
        connectionId: c.id,
      });
      if (out.length >= limit) break;
    }
    return out;
  }

  async getThread(userId: string, threadId: string, page = 1, limit = 50) {
    const take = Math.min(200, Math.max(1, limit));
    const safePage = Math.max(1, page);
    const skip = (safePage - 1) * take;
    const where = {
      threadId,
      OR: [{ senderId: userId }, { recipientId: userId }],
    };

    const [newestFirst, total] = await Promise.all([
      prisma.userMessage.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: {
          sender: { select: { id: true, name: true, role: true } },
        },
      }),
      prisma.userMessage.count({ where }),
    ]);

    await prisma.userMessage.updateMany({
      where: { threadId, recipientId: userId, isRead: false },
      data: { isRead: true },
    });

    // Chronological for the chat pane (oldest → newest within this window).
    const items = newestFirst.slice().reverse();
    const pages = Math.max(1, Math.ceil(total / take));
    return {
      items,
      total,
      page: safePage,
      limit: take,
      pages,
      hasMore: safePage < pages,
    };
  }

  async resolveThreadRecipient(userId: string, threadId: string): Promise<string | null> {
    const last = await prisma.userMessage.findFirst({
      where: {
        threadId,
        OR: [{ senderId: userId }, { recipientId: userId }],
      },
      orderBy: { createdAt: "desc" },
      select: { senderId: true, recipientId: true },
    });
    if (!last) return null;
    return last.senderId === userId ? last.recipientId : last.senderId;
  }

  async adminSendToUser(adminId: string, userId: string, subject: string, body: string) {
    return this.send({
      senderId: adminId,
      recipientId: userId,
      subject: subject || "Message from Celeventic Admin",
      body,
    });
  }

  async replyToLead(senderId: string, leadId: string, body: string) {
    const lead = await prisma.vendorLead.findUnique({
      where: { id: leadId },
      include: { vendor: { select: { userId: true, businessName: true } } },
    });
    if (!lead) throw new Error("Lead not found");

    const isVendor = lead.vendor.userId === senderId;
    const recipientId = isVendor ? lead.organizerId : lead.vendor.userId;

    if (senderId !== lead.organizerId && senderId !== lead.vendor.userId) {
      throw new Error("Not authorized for this conversation");
    }

    return this.send({
      senderId,
      recipientId,
      body,
      leadId,
      threadId: `lead:${leadId}`,
      subject: isVendor
        ? `Reply from ${lead.vendor.businessName}`
        : "Vendor message reply",
    });
  }
}

export const messageService = new MessageService();
