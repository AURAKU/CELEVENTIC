import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { clampPage } from "@/lib/pagination";
import { notificationService } from "@/services/notifications/notification.service";
import {
  enqueueOutboxEvent,
  userChannel,
} from "@/services/ecosystem/realtime-bus.service";
import { queryInboxThreadPage } from "@/services/messages/inbox-query";
import { eventIdForGroup } from "@/lib/celeme/thread-extras";

/** Page window for a conversation media gallery. An empty thread stays on page 1. */
export function messageListWindow(page: number, limit: number, total: number, max = 48) {
  const take = Math.min(max, Math.max(1, Math.floor(limit) || 1));
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const pages = count === 0 ? 1 : Math.ceil(count / take);
  const current = Math.min(clampPage(page), pages);
  return { take, page: current, pages, skip: (current - 1) * take, hasMore: current < pages };
}

export interface SendMessageInput {
  senderId: string;
  recipientId: string;
  body: string;
  subject?: string;
  threadId?: string;
  leadId?: string;
  attachmentId?: string;
  replyToMessageId?: string;
  forwardedFromMessageId?: string;
  clientMessageId?: string;
  /** Forward may reuse an attachment the actor can already read. */
  allowAccessibleAttachment?: boolean;
  /** Connect Back intros are gated by connectBackEnabled, not CeleMe NOBODY. */
  bypassMessagingPolicy?: boolean;
}

export class MessageService {
  private async findClientMessage(senderId: string, clientMessageId: string) {
    const prior = await prisma.ecosystemOutboxEvent.findUnique({
      where: { idempotencyKey: `celeme:msg-client:${senderId}:${clientMessageId}` },
      select: { payloadJson: true },
    });
    if (!prior?.payloadJson) return null;
    try {
      const payload = JSON.parse(prior.payloadJson) as { messageId?: string };
      if (!payload.messageId) return null;
      return prisma.userMessage.findFirst({
        where: { id: payload.messageId, senderId, deletedAt: null },
        include: {
          sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
          recipient: { select: { id: true, name: true, role: true, avatarUrl: true } },
        },
      });
    } catch {
      return null;
    }
  }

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

  async groupThreadIdsForUser(userId: string): Promise<string[]> {
    const memberships = await prisma.celeMeGroupMember.findMany({
      where: { userId },
      select: { groupId: true },
    });
    return memberships.map((m) => `group:${m.groupId}`);
  }

  async searchAuthorizedMessages(userId: string, q: string, limit = 5) {
    const query = q.trim();
    if (query.length < 2) return [];
    const groupThreadIds = await this.groupThreadIdsForUser(userId);
    return prisma.userMessage.findMany({
      where: {
        deletedAt: null,
        body: { contains: query },
        OR: [
          {
            AND: [
              { NOT: { threadId: { startsWith: "group:" } } },
              { OR: [{ senderId: userId }, { recipientId: userId }] },
            ],
          },
          ...(groupThreadIds.length > 0 ? [{ threadId: { in: groupThreadIds } }] : []),
        ],
      },
      select: { id: true, body: true, createdAt: true, threadId: true },
      take: Math.min(20, Math.max(1, limit)),
      orderBy: { createdAt: "desc" },
    });
  }

  async assertThreadAccess(userId: string, threadId: string): Promise<void> {
    if (threadId.startsWith("group:")) {
      await this.assertGroupMembership(userId, threadId);
      return;
    }
    const participant = await prisma.userMessage.findFirst({
      where: { threadId, OR: [{ senderId: userId }, { recipientId: userId }] },
      select: { id: true },
    });
    if (!participant) throw new Error("Conversation not found");
  }

  async assertGroupMembership(userId: string, threadId: string): Promise<string[]> {
    if (!threadId.startsWith("group:")) return [];
    const groupId = threadId.slice("group:".length);
    const members = await prisma.celeMeGroupMember.findMany({
      where: { groupId },
      select: { userId: true, role: true },
    });
    const ids = members.map((m) => m.userId);
    if (!ids.includes(userId)) throw new Error("You are not a member of this group");
    return ids;
  }

  async userCanAccessMessage(userId: string, message: { senderId: string; recipientId: string; threadId: string }) {
    if (message.senderId === userId || message.recipientId === userId) return true;
    if (message.threadId.startsWith("group:")) {
      try {
        await this.assertGroupMembership(userId, message.threadId);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  /**
   * Full participant authorization for private messaging attachments.
   * Owner always allowed; DM peers if not blocked; group only while currently a member.
   */
  async assertAttachmentAccess(
    actorUserId: string,
    attachmentId: string
  ): Promise<{ allowed: boolean; reason?: string }> {
    const asset = await prisma.privateMediaAsset.findUnique({
      where: { id: attachmentId },
      select: { id: true, ownerUserId: true, deletedAt: true, domain: true },
    });
    if (!asset || asset.deletedAt) return { allowed: false, reason: "not_found" };
    if (asset.ownerUserId === actorUserId) return { allowed: true };

    const msg = await prisma.userMessage.findFirst({
      where: { attachmentId, deletedAt: null },
      select: { senderId: true, recipientId: true, threadId: true },
      orderBy: { createdAt: "desc" },
    });
    if (!msg) return { allowed: false, reason: "no_message_reference" };

    if (msg.threadId.startsWith("group:")) {
      const groupId = msg.threadId.slice("group:".length);
      const member = await prisma.celeMeGroupMember.findUnique({
        where: { groupId_userId: { groupId, userId: actorUserId } },
        select: { id: true },
      });
      if (!member) return { allowed: false, reason: "not_group_member" };
      return { allowed: true };
    }

    const peer =
      msg.senderId === actorUserId
        ? msg.recipientId
        : msg.recipientId === actorUserId
          ? msg.senderId
          : null;
    if (!peer) return { allowed: false, reason: "not_thread_participant" };
    if (await this.isBlockedEitherWay(actorUserId, peer)) {
      return { allowed: false, reason: "blocked" };
    }
    return { allowed: true };
  }

  /**
   * Group admin: add members (OWNER/ADMIN only).
   */
  async addGroupMembers(actorId: string, groupId: string, memberIds: string[]) {
    const actor = await prisma.celeMeGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    if (!actor || (actor.role !== "OWNER" && actor.role !== "ADMIN")) {
      throw new Error("Only group owners or admins can add members");
    }
    const unique = Array.from(new Set(memberIds)).filter((id) => id !== actorId).slice(0, 40);
    for (const userId of unique) {
      await prisma.celeMeGroupMember.upsert({
        where: { groupId_userId: { groupId, userId } },
        create: { groupId, userId, role: "MEMBER" },
        update: {},
      });
    }
    return { ok: true as const, added: unique.length };
  }

  async removeGroupMember(actorId: string, groupId: string, memberId: string) {
    const actor = await prisma.celeMeGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    if (!actor || (actor.role !== "OWNER" && actor.role !== "ADMIN")) {
      throw new Error("Only group owners or admins can remove members");
    }
    if (memberId === actorId) throw new Error("Use leave group instead of removing yourself");
    const target = await prisma.celeMeGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: memberId } },
    });
    if (!target) return { ok: true as const };
    if (target.role === "OWNER") throw new Error("Cannot remove the group owner");
    await prisma.celeMeGroupMember.delete({
      where: { groupId_userId: { groupId, userId: memberId } },
    });
    return { ok: true as const };
  }

  async leaveGroup(userId: string, groupId: string) {
    const membership = await prisma.celeMeGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!membership) throw new Error("You are not a member of this group");
    if (membership.role === "OWNER") {
      const others = await prisma.celeMeGroupMember.count({
        where: { groupId, userId: { not: userId } },
      });
      if (others > 0) {
        throw new Error("Transfer ownership or remove members before the owner leaves");
      }
    }
    await prisma.celeMeGroupMember.delete({
      where: { groupId_userId: { groupId, userId } },
    });
    return { ok: true as const, threadId: `group:${groupId}` };
  }

  async updateGroupProfile(
    actorId: string,
    groupId: string,
    patch: { name?: string; avatarUrl?: string | null }
  ) {
    const actor = await prisma.celeMeGroupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    if (!actor || (actor.role !== "OWNER" && actor.role !== "ADMIN")) {
      throw new Error("Only group owners or admins can update the group");
    }
    return prisma.celeMeGroup.update({
      where: { id: groupId },
      data: {
        ...(patch.name ? { name: patch.name.trim().slice(0, 80) } : {}),
        ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
      },
    });
  }

  async searchThreadMessages(userId: string, threadId: string, query: string, limit = 30) {
    const q = query.trim();
    if (q.length < 2) return [];
    if (threadId.startsWith("group:")) {
      await this.assertGroupMembership(userId, threadId);
    } else {
      const access = await prisma.userMessage.findFirst({
        where: { threadId, OR: [{ senderId: userId }, { recipientId: userId }] },
        select: { id: true },
      });
      if (!access) throw new Error("Conversation not found");
    }
    const rows = await prisma.userMessage.findMany({
      where: {
        threadId,
        deletedAt: null,
        body: { contains: q },
        ...(threadId.startsWith("group:")
          ? {}
          : { OR: [{ senderId: userId }, { recipientId: userId }] }),
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(50, Math.max(1, limit)),
      select: {
        id: true,
        body: true,
        createdAt: true,
        sender: { select: { id: true, name: true, avatarUrl: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
      sender: r.sender,
    }));
  }

  async listThreadMedia(userId: string, threadId: string, page = 1, limit = 24) {
    if (threadId.startsWith("group:")) {
      await this.assertGroupMembership(userId, threadId);
    } else {
      const access = await prisma.userMessage.findFirst({
        where: { threadId, OR: [{ senderId: userId }, { recipientId: userId }] },
        select: { id: true },
      });
      if (!access) throw new Error("Conversation not found");
    }
    const where = {
      threadId,
      deletedAt: null,
      attachmentId: { not: null as string | null },
      ...(threadId.startsWith("group:")
        ? {}
        : { OR: [{ senderId: userId }, { recipientId: userId }] }),
    };
    const total = await prisma.userMessage.count({ where });
    const window = messageListWindow(page, limit, total);
    const rows = await prisma.userMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.take,
      select: {
        id: true,
        attachmentId: true,
        createdAt: true,
        sender: { select: { id: true, name: true, avatarUrl: true } },
      },
    });
    return {
      items: rows.map((r) => ({
        messageId: r.id,
        attachmentId: r.attachmentId!,
        createdAt: r.createdAt.toISOString(),
        sender: r.sender,
      })),
      total,
      page: window.page,
      limit: window.take,
      pages: window.pages,
      hasMore: window.hasMore,
    };
  }

  async send(input: SendMessageInput) {
    const threadId =
      input.threadId ??
      (input.leadId ? `lead:${input.leadId}` : `direct:${randomUUID()}`);

    const isGroupThread = threadId.startsWith("group:");
    let groupMemberIds: string[] = [];
    if (isGroupThread) {
      const groupId = threadId.slice("group:".length);
      const members = await prisma.celeMeGroupMember.findMany({
        where: { groupId },
        select: { userId: true },
      });
      groupMemberIds = members.map((m) => m.userId);
      if (!groupMemberIds.includes(input.senderId)) {
        throw new Error("You are not a member of this group");
      }
    } else {
      if (await this.isBlockedEitherWay(input.senderId, input.recipientId)) {
        throw new Error("You cannot message this person.");
      }

      const privacy = await prisma.userEcosystemPrivacySetting
        .findUnique({ where: { userId: input.recipientId } })
        .catch(() => null);
      if (privacy?.messagingPolicy === "NOBODY" && !input.leadId && !input.bypassMessagingPolicy) {
        throw new Error("This person is not accepting messages.");
      }
    }

    if (input.attachmentId) {
      const asset = await prisma.privateMediaAsset.findUnique({
        where: { id: input.attachmentId },
        select: { id: true, ownerUserId: true, deletedAt: true, domain: true },
      });
      if (!asset || asset.deletedAt || asset.domain !== "messaging") {
        throw new Error("Invalid or unauthorized attachment");
      }
      if (asset.ownerUserId !== input.senderId) {
        if (!input.allowAccessibleAttachment) {
          throw new Error("Invalid or unauthorized attachment");
        }
        const access = await this.assertAttachmentAccess(input.senderId, asset.id);
        if (!access.allowed) throw new Error("Invalid or unauthorized attachment");
      }
    }

    if (input.replyToMessageId) {
      const parent = await prisma.userMessage.findFirst({
        where: {
          id: input.replyToMessageId,
          threadId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!parent) throw new Error("Reply target not found in this conversation");
    }

    const storageRecipientId = isGroupThread
      ? groupMemberIds.find((id) => id !== input.senderId) ?? input.senderId
      : input.recipientId;

    const clientMessageId = input.clientMessageId?.trim().slice(0, 80) || "";
    if (clientMessageId) {
      const existingClientMessage = await this.findClientMessage(input.senderId, clientMessageId);
      if (existingClientMessage) return existingClientMessage;
    }

    if (input.attachmentId) {
      const existing = await prisma.userMessage.findFirst({
        where: {
          senderId: input.senderId,
          threadId,
          attachmentId: input.attachmentId,
          deletedAt: null,
        },
        include: {
          sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
          recipient: { select: { id: true, name: true, role: true, avatarUrl: true } },
        },
      });
      if (existing) return existing;
    }

    const message = await prisma.userMessage.create({
      data: {
        senderId: input.senderId,
        recipientId: storageRecipientId,
        subject: input.subject,
        body: input.body,
        threadId,
        leadId: input.leadId,
        attachmentId: input.attachmentId,
        replyToMessageId: input.replyToMessageId,
        forwardedFromMessageId: input.forwardedFromMessageId,
      },
      include: {
        sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
        recipient: { select: { id: true, name: true, role: true, avatarUrl: true } },
      },
    });

    if (clientMessageId) {
      try {
        const queued = await enqueueOutboxEvent({
          domain: "messaging",
          eventType: "celeme.message.client",
          channel: userChannel(input.senderId),
          recipientUserId: input.senderId,
          idempotencyKey: `celeme:msg-client:${input.senderId}:${clientMessageId}`,
          payload: { messageId: message.id, threadId },
        });
        const winnerId = typeof queued.event.payload.messageId === "string" ? queued.event.payload.messageId : "";
        if (queued.deduplicated && winnerId && winnerId !== message.id) {
          await prisma.userMessage.update({
            where: { id: message.id },
            data: { deletedAt: new Date() },
          });
          const winner = await this.findClientMessage(input.senderId, clientMessageId);
          if (winner) return winner;
        }
      } catch {
        const existingAfterFailure = await this.findClientMessage(input.senderId, clientMessageId);
        if (existingAfterFailure) {
          if (existingAfterFailure.id !== message.id) {
            await prisma.userMessage.update({
              where: { id: message.id },
              data: { deletedAt: new Date() },
            });
          }
          return existingAfterFailure;
        }
      }
    }

    const link = `/dashboard/messages?thread=${encodeURIComponent(threadId)}`;

    if (!isGroupThread) {
      const muted = await prisma.celeMeThreadPreference.findUnique({
        where: {
          userId_threadId: { userId: input.recipientId, threadId },
        },
        select: { muted: true },
      });

      if (!muted?.muted) {
        await notificationService.notify(input.recipientId, {
          title: input.subject ?? `Message from ${message.sender.name}`,
          message: input.body.slice(0, 200),
          type: "message",
          link,
        });
      }
    } else {
      for (const memberId of groupMemberIds.filter((id) => id !== input.senderId)) {
        const muted = await prisma.celeMeThreadPreference.findUnique({
          where: { userId_threadId: { userId: memberId, threadId } },
          select: { muted: true },
        });
        if (muted?.muted) continue;
        await notificationService.notify(memberId, {
          title: input.subject ?? `Group · ${message.sender.name}`,
          message: input.body.slice(0, 200),
          type: "message",
          link,
        });
      }
    }

    // Durable realtime fan-out (local bus and/or Redis) — CM-1
    // Persisted message ≠ delivered: outbox failures are observable, not swallowed.
    const { summarizeOutboxAttempts, logOutboxFailures } = await import(
      "@/lib/ecosystem/outbox-observability"
    );
    const notifyIds = isGroupThread
      ? groupMemberIds.filter((id) => id !== input.senderId)
      : [input.recipientId];
    const outboxAttempts = await Promise.all(
      notifyIds.map(async (recipientUserId) => {
        try {
          const result = await enqueueOutboxEvent({
            domain: "messaging",
            eventType: "celeme.message.created",
            channel: userChannel(recipientUserId),
            recipientUserId,
            idempotencyKey: `celeme:msg:${message.id}:${recipientUserId}`,
            payload: {
              threadId,
              messageId: message.id,
              senderId: input.senderId,
              senderName: message.sender.name,
              preview: input.body.slice(0, 120),
              attachmentId: input.attachmentId ?? null,
              replyToMessageId: input.replyToMessageId ?? null,
              createdAt: message.createdAt.toISOString(),
            },
          });
          return {
            recipientUserId,
            ok: true as const,
            deduplicated: result.deduplicated,
            streamSeq: result.event.streamSeq,
          };
        } catch (err) {
          return {
            recipientUserId,
            ok: false as const,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      })
    );
    const outboxSummary = summarizeOutboxAttempts(outboxAttempts);
    logOutboxFailures(`celeme.message.created:${message.id}`, outboxSummary);

    const { getThreadDisappear, markMessageExpiry } = await import("@/lib/celeme/thread-extras");
    const ttl = getThreadDisappear(threadId);
    if (ttl) markMessageExpiry(message.id, ttl);

    return Object.assign(message, {
      outbox: outboxSummary,
      /** True only when durable fan-out rows were persisted for all recipients */
      realtimeDurable: outboxSummary.durableFanoutComplete,
      disappearSeconds: ttl || undefined,
    });
  }

  async getInbox(userId: string, page = 1, limit = 20, searchQuery?: string) {
    const take = Math.min(100, Math.max(1, limit));
    const safePage = Math.max(1, page);
    const groupThreadIds = await this.groupThreadIdsForUser(userId);
    const pageResult = await queryInboxThreadPage({
      userId,
      groupThreadIds,
      page: safePage,
      limit: take,
      searchQuery,
    });

    const messages = pageResult.lastMessageIds.length
      ? await prisma.userMessage.findMany({
          where: { id: { in: pageResult.lastMessageIds } },
          include: {
            sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
            recipient: { select: { id: true, name: true, role: true, avatarUrl: true } },
            lead: {
              select: {
                id: true,
                vendor: { select: { businessName: true, slug: true } },
              },
            },
          },
        })
      : [];
    const byId = new Map(messages.map((message) => [message.id, message]));

    const groupThreadIdList = pageResult.threadIds.filter((id) => id.startsWith("group:"));
    const dmThreadIds = pageResult.threadIds.filter((id) => !id.startsWith("group:"));
    const readStates = groupThreadIdList.length
      ? await prisma.celeMeThreadReadState.findMany({
          where: { userId, threadId: { in: groupThreadIdList } },
        })
      : [];
    const lastReadAtByThread = new Map(
      readStates.map((row) => [row.threadId, row.lastReadAt] as const)
    );

    const dmUnread = dmThreadIds.length
      ? await prisma.userMessage.groupBy({
          by: ["threadId"],
          where: {
            threadId: { in: dmThreadIds },
            recipientId: userId,
            isRead: false,
            deletedAt: null,
          },
          _count: { _all: true },
        })
      : [];
    const unreadByThread = new Map(dmUnread.map((row) => [row.threadId, row._count._all]));

    for (const threadId of groupThreadIdList) {
      const lastReadAt = lastReadAtByThread.get(threadId) ?? new Date(0);
      const unread = await prisma.userMessage.count({
        where: {
          threadId,
          senderId: { not: userId },
          deletedAt: null,
          createdAt: { gt: lastReadAt },
        },
      });
      unreadByThread.set(threadId, unread);
    }

    const items = pageResult.lastMessageIds.flatMap((id, index) => {
      const message = byId.get(id);
      if (!message) return [];
      const isRecipient = message.recipientId === userId;
      const other = isRecipient ? message.sender : message.recipient;
      return [
        {
          threadId: pageResult.threadIds[index] ?? message.threadId,
          leadId: message.leadId,
          subject: message.subject ?? message.lead?.vendor?.businessName ?? null,
          lastMessage: message.body,
          lastAt: message.createdAt.toISOString(),
          unread: unreadByThread.get(message.threadId) ?? 0,
          otherParty: other,
          vendorName: message.lead?.vendor?.businessName,
        },
      ];
    });

    const total = pageResult.total;
    const pages = Math.max(1, Math.ceil(total / take) || 1);
    return {
      items,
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

  async unblockUser(blockerUserId: string, blockedUserId: string) {
    await prisma.celeMeUserBlock.deleteMany({ where: { blockerUserId, blockedUserId } });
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
    if (input.messageId) {
      const message = await prisma.userMessage.findFirst({
        where: { id: input.messageId, deletedAt: null },
        select: { id: true, threadId: true, senderId: true, recipientId: true },
      });
      if (!message || !(await this.userCanAccessMessage(input.reporterUserId, message))) {
        throw new Error("Message not found");
      }
    } else if (input.threadId) {
      await this.assertThreadAccess(input.reporterUserId, input.threadId);
    }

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

  async reactToMessage(userId: string, messageId: string, emoji: string) {
    const clean = emoji.trim().slice(0, 16);
    if (!clean) throw new Error("Emoji required");
    const message = await prisma.userMessage.findFirst({
      where: { id: messageId, deletedAt: null },
      select: { id: true, threadId: true, senderId: true, recipientId: true },
    });
    if (!message || !(await this.userCanAccessMessage(userId, message))) {
      throw new Error("Message not found");
    }

    const existing = await prisma.celeMeMessageReaction.findUnique({
      where: {
        messageId_userId_emoji: { messageId, userId, emoji: clean },
      },
    });
    if (existing) {
      await prisma.celeMeMessageReaction.delete({ where: { id: existing.id } });
      return { toggled: "removed" as const, emoji: clean, messageId };
    }
    await prisma.celeMeMessageReaction.create({
      data: { messageId, userId, emoji: clean },
    });

    const notifyIds =
      message.threadId.startsWith("group:")
        ? (await this.assertGroupMembership(userId, message.threadId)).filter((id) => id !== userId)
        : [message.senderId === userId ? message.recipientId : message.senderId];

    const { logOutboxFailures, summarizeOutboxAttempts } = await import(
      "@/lib/ecosystem/outbox-observability"
    );
    const reactAttempts = await Promise.all(
      notifyIds.map(async (notifyUserId) => {
        try {
          const result = await enqueueOutboxEvent({
            domain: "messaging",
            eventType: "celeme.message.reaction",
            channel: userChannel(notifyUserId),
            recipientUserId: notifyUserId,
            idempotencyKey: `celeme:react:${messageId}:${userId}:${clean}:${Date.now()}`,
            payload: { messageId, threadId: message.threadId, userId, emoji: clean },
          });
          return {
            recipientUserId: notifyUserId,
            ok: true as const,
            streamSeq: result.event.streamSeq,
          };
        } catch (err) {
          return {
            recipientUserId: notifyUserId,
            ok: false as const,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      })
    );
    logOutboxFailures(`celeme.message.reaction:${messageId}`, summarizeOutboxAttempts(reactAttempts));
    return { toggled: "added" as const, emoji: clean, messageId };
  }

  async setThreadPreference(
    userId: string,
    threadId: string,
    patch: { pinned?: boolean; muted?: boolean; archived?: boolean }
  ) {
    await this.assertThreadAccess(userId, threadId);
    return prisma.celeMeThreadPreference.upsert({
      where: { userId_threadId: { userId, threadId } },
      create: {
        userId,
        threadId,
        pinned: patch.pinned ?? false,
        muted: patch.muted ?? false,
        archived: patch.archived ?? false,
      },
      update: patch,
    });
  }

  async softDeleteMessage(userId: string, messageId: string) {
    const message = await prisma.userMessage.findFirst({
      where: { id: messageId, senderId: userId, deletedAt: null },
    });
    if (!message) throw new Error("Only the sender can delete this message");
    const deleted = await prisma.userMessage.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), body: "", attachmentId: null },
    });
    if (message.attachmentId) {
      const remaining = await prisma.userMessage.findFirst({
        where: { attachmentId: message.attachmentId, deletedAt: null },
        select: { id: true },
      });
      if (!remaining) {
        await prisma.privateMediaAsset.updateMany({
          where: { id: message.attachmentId, domain: "messaging", deletedAt: null },
          data: { deletedAt: new Date() },
        });
      }
    }
    return deleted;
  }

  async editMessage(userId: string, messageId: string, body: string) {
    const trimmed = body.trim();
    if (!trimmed) throw new Error("Message body required");
    const message = await prisma.userMessage.findFirst({
      where: { id: messageId, senderId: userId, deletedAt: null },
    });
    if (!message) throw new Error("Only the sender can edit this message");
    const ageMs = Date.now() - message.createdAt.getTime();
    if (ageMs > 15 * 60 * 1000) throw new Error("Edit window expired (15 minutes)");
    return prisma.userMessage.update({
      where: { id: messageId },
      data: { body: trimmed.slice(0, 8000), editedAt: new Date() },
    });
  }

  async emitTyping(userId: string, threadId: string, recipientId: string) {
    await this.assertThreadAccess(userId, threadId);
    if (threadId.startsWith("group:")) {
      const members = await this.assertGroupMembership(userId, threadId);
      if (!members.includes(recipientId) || recipientId === userId) return { ok: false as const };
    } else {
      const peerMessage = await prisma.userMessage.findFirst({
        where: {
          threadId,
          OR: [
            { senderId: userId, recipientId },
            { senderId: recipientId, recipientId: userId },
          ],
        },
        select: { id: true },
      });
      if (!peerMessage) return { ok: false as const };
    }
    if (await this.isBlockedEitherWay(userId, recipientId)) return { ok: false as const };
    try {
      await enqueueOutboxEvent({
        domain: "messaging",
        eventType: "celeme.typing",
        channel: userChannel(recipientId),
        recipientUserId: recipientId,
        idempotencyKey: `celeme:typing:${threadId}:${userId}:${Math.floor(Date.now() / 2000)}`,
        payload: { threadId, userId, at: new Date().toISOString() },
      });
      return { ok: true as const, realtimeDurable: true as const };
    } catch (err) {
      console.error("[ecosystem.outbox] celeme.typing failed", err);
      return { ok: true as const, realtimeDurable: false as const };
    }
  }

  async createGroup(creatorId: string, name: string, memberIds: string[], eventId?: string) {
    const cleanName = name.trim().slice(0, 80);
    if (cleanName.length < 2) throw new Error("Group name required");
    let linkedEventId: string | null = null;
    if (eventId?.trim()) {
      const { resolveEventAccess } = await import("@/lib/workspace/event-access");
      const actor = await prisma.user.findUnique({ where: { id: creatorId }, select: { role: true } });
      const ctx = await resolveEventAccess(eventId.trim(), creatorId, actor?.role ?? "GUEST");
      if (!ctx) throw new Error("Event not found or you do not have access to it");
      linkedEventId = eventId.trim();
    }
    const uniqueMembers = Array.from(new Set([creatorId, ...memberIds])).slice(0, 50);
    const group = await prisma.celeMeGroup.create({
      data: {
        name: cleanName,
        createdById: creatorId,
        members: {
          create: uniqueMembers.map((userId) => ({
            userId,
            role: userId === creatorId ? "OWNER" : "MEMBER",
          })),
        },
      },
    });
    if (linkedEventId) {
      const { linkGroupToEvent } = await import("@/lib/celeme/thread-extras");
      linkGroupToEvent(group.id, linkedEventId);
    }
    return Object.assign(group, { eventId: linkedEventId });
  }

  async listGroupsForUser(userId: string, page = 1, limit = 50) {
    const take = Math.min(50, Math.max(1, Math.floor(limit) || 50));
    const safePage = Math.max(1, Math.floor(page) || 1);
    const skip = (safePage - 1) * take;
    const [memberships, total] = await Promise.all([
      prisma.celeMeGroupMember.findMany({
        where: { userId },
        include: { group: true },
        orderBy: { joinedAt: "desc" },
        skip,
        take,
      }),
      prisma.celeMeGroupMember.count({ where: { userId } }),
    ]);
    return {
      items: memberships.map((m) => ({
        id: m.group.id,
        name: m.group.name,
        role: m.role,
        threadId: `group:${m.group.id}`,
        eventId: eventIdForGroup(m.group.id),
      })),
      page: safePage,
      limit: take,
      total,
      pages: Math.max(1, Math.ceil(total / take)),
    };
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

    let where: Record<string, unknown>;
    if (threadId.startsWith("group:")) {
      await this.assertGroupMembership(userId, threadId);
      where = { threadId };
    } else {
      const participant = await prisma.userMessage.findFirst({
        where: { threadId, OR: [{ senderId: userId }, { recipientId: userId }] },
        select: { id: true },
      });
      if (!participant) {
        const exists = await prisma.userMessage.findFirst({
          where: { threadId },
          select: { id: true },
        });
        if (exists) throw new Error("You cannot open this conversation.");
      }
      where = {
        threadId,
        OR: [{ senderId: userId }, { recipientId: userId }],
      };
    }

    const { expiredMessageIds, clearMessageExpiry } = await import("@/lib/celeme/thread-extras");
    const expired = expiredMessageIds();
    if (expired.length > 0) {
      await prisma.userMessage.updateMany({
        where: { id: { in: expired }, deletedAt: null },
        data: { deletedAt: new Date(), body: "", attachmentId: null },
      });
      for (const id of expired) clearMessageExpiry(id);
    }

    const [newestFirst, total] = await Promise.all([
      prisma.userMessage.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: {
          sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
        },
      }),
      prisma.userMessage.count({ where }),
    ]);

    // DM: message-row isRead is per recipient. Groups: per-member cursor only.
    if (!threadId.startsWith("group:")) {
      await prisma.userMessage.updateMany({
        where: { threadId, recipientId: userId, isRead: false, deletedAt: null },
        data: { isRead: true, deliveredAt: new Date() },
      });
    }

    // Chronological for the chat pane (oldest → newest within this window).
    const items = newestFirst
      .slice()
      .reverse()
      .map((m) => ({
        ...m,
        body: m.deletedAt ? "This message was deleted" : m.body,
        attachmentId: m.deletedAt ? null : m.attachmentId,
      }));

    const latest = items.length ? items[items.length - 1] : null;
    if (latest) {
      await prisma.celeMeThreadReadState.upsert({
        where: { userId_threadId: { userId, threadId } },
        create: {
          userId,
          threadId,
          lastReadMessageId: latest.id,
          lastReadAt: latest.createdAt,
        },
        update: {
          lastReadMessageId: latest.id,
          lastReadAt: latest.createdAt,
        },
      });
    }

    const pages = Math.max(1, Math.ceil(total / take));

    const messageIds = items.map((m) => m.id);
    const reactions = messageIds.length
      ? await prisma.celeMeMessageReaction.findMany({
          where: { messageId: { in: messageIds } },
          select: { messageId: true, userId: true, emoji: true },
        })
      : [];
    const reactionsByMessage = new Map<string, Array<{ userId: string; emoji: string }>>();
    for (const r of reactions) {
      const list = reactionsByMessage.get(r.messageId) ?? [];
      list.push({ userId: r.userId, emoji: r.emoji });
      reactionsByMessage.set(r.messageId, list);
    }

    const attachmentIds = items
      .map((m) => m.attachmentId)
      .filter((id): id is string => Boolean(id));
    const attachments = attachmentIds.length
      ? await prisma.privateMediaAsset.findMany({
          where: { id: { in: attachmentIds }, deletedAt: null },
          select: { id: true, mimeType: true },
        })
      : [];
    const mimeByAttachment = new Map(attachments.map((asset) => [asset.id, asset.mimeType]));

    return {
      items: items.map((m) => ({
        ...m,
        attachmentMimeType: m.attachmentId ? mimeByAttachment.get(m.attachmentId) ?? null : null,
        reactions: reactionsByMessage.get(m.id) ?? [],
      })),
      total,
      page: safePage,
      limit: take,
      pages,
      hasMore: safePage < pages,
    };
  }

  async forwardMessage(userId: string, messageId: string, targetThreadId: string) {
    const source = await prisma.userMessage.findFirst({
      where: { id: messageId, deletedAt: null },
      select: {
        id: true,
        body: true,
        threadId: true,
        senderId: true,
        recipientId: true,
        attachmentId: true,
      },
    });
    if (!source || !(await this.userCanAccessMessage(userId, source))) {
      throw new Error("Message not found");
    }
    await this.assertThreadAccess(userId, targetThreadId);
    const recipientId = targetThreadId.startsWith("group:")
      ? userId
      : await this.resolveThreadRecipient(userId, targetThreadId);
    if (!recipientId) throw new Error("Choose a conversation you belong to.");
    const body = source.body.trim() || (source.attachmentId ? "Attachment" : "");
    if (!body) throw new Error("This message cannot be forwarded.");
    return this.send({
      senderId: userId,
      recipientId,
      body,
      threadId: targetThreadId,
      attachmentId: source.attachmentId ?? undefined,
      forwardedFromMessageId: source.id,
      allowAccessibleAttachment: Boolean(source.attachmentId),
    });
  }

  async assertCallPeer(userId: string, threadId: string, recipientId: string): Promise<void> {
    await this.assertThreadAccess(userId, threadId);
    if (!recipientId || recipientId === userId) {
      throw new Error("Call recipient is not in this conversation");
    }
    if (threadId.startsWith("group:")) {
      const members = await this.assertGroupMembership(userId, threadId);
      if (!members.includes(recipientId)) {
        throw new Error("Call recipient is not in this conversation");
      }
      return;
    }
    const peer = await this.resolveThreadRecipient(userId, threadId);
    if (peer !== recipientId) {
      throw new Error("Call recipient is not in this conversation");
    }
  }

  async shareCelePayDraft(userId: string, threadId: string, intentId: string) {
    await this.assertThreadAccess(userId, threadId);
    const { createPrismaCelePayIntentRepository } = await import(
      "@/services/celepay/intent.repository"
    );
    const { buildCelePayDraftShareBody } = await import("@/lib/celeme/celepay-draft-share");
    const intent = await createPrismaCelePayIntentRepository().findOwned(userId, intentId);
    if (!intent || intent.status !== "DRAFT") {
      throw new Error("Payment draft not found");
    }
    if (new Date(intent.expiresAt).getTime() <= Date.now()) {
      throw new Error("This payment draft has expired");
    }
    const recipientId = threadId.startsWith("group:")
      ? userId
      : await this.resolveThreadRecipient(userId, threadId);
    if (!recipientId) throw new Error("Choose a conversation you belong to.");
    if (!threadId.startsWith("group:") && recipientId !== intent.recipientUserId) {
      throw new Error("Share this draft in the conversation with its recipient.");
    }
    return this.send({
      senderId: userId,
      recipientId,
      body: buildCelePayDraftShareBody(intent),
      threadId,
    });
  }

  async shareCeleYouCard(userId: string, threadId: string, cardId: string) {
    await this.assertThreadAccess(userId, threadId);
    const { buildCeleYouCardShareBody } = await import("@/lib/celeme/celeyou-card-share");
    const { digitalCardPublicUrl } = await import("@/lib/digital-business-card/types");
    const card = await prisma.digitalBusinessCard.findFirst({
      where: { id: cardId, userId, deletedAt: null },
      select: { id: true, slug: true, displayName: true, isPublished: true },
    });
    if (!card || !card.isPublished) throw new Error("CeleYou card not found");
    const recipientId = threadId.startsWith("group:")
      ? userId
      : await this.resolveThreadRecipient(userId, threadId);
    if (!recipientId) throw new Error("Choose a conversation you belong to.");
    return this.send({
      senderId: userId,
      recipientId,
      body: buildCeleYouCardShareBody({
        displayName: card.displayName,
        url: digitalCardPublicUrl(card.slug),
      }),
      threadId,
    });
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

  async replyToLead(
    senderId: string,
    leadId: string,
    body: string,
    extras?: {
      attachmentId?: string;
      replyToMessageId?: string;
      clientMessageId?: string;
    }
  ) {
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
      attachmentId: extras?.attachmentId,
      replyToMessageId: extras?.replyToMessageId,
      clientMessageId: extras?.clientMessageId,
      subject: isVendor
        ? `Reply from ${lead.vendor.businessName}`
        : "Vendor message reply",
    });
  }
}

export const messageService = new MessageService();
