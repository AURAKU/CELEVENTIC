import { prisma } from "@/lib/prisma";
import { parsePaginationInput, paginatedResult, FEED_LIMIT } from "@/lib/pagination";
import { getCeleMeCallCapability } from "@/lib/celeme/call-capability";
import {
  deferredCallingNotificationWhere,
  isDeferredCallingNotification,
} from "@/lib/celeme/notification-copy";

function customerNotificationWhere(userId: string) {
  if (getCeleMeCallCapability().available) return { userId };
  return { userId, ...deferredCallingNotificationWhere() };
}

export interface NotifyInput {
  title: string;
  message: string;
  type: string;
  link?: string;
}

export class NotificationService {
  async notify(userId: string, input: NotifyInput) {
    if (
      !getCeleMeCallCapability().available &&
      isDeferredCallingNotification(input.title, input.message, input.type)
    ) {
      return null;
    }
    return prisma.notification.create({
      data: {
        userId,
        title: input.title,
        message: input.message,
        type: input.type,
        link: input.link,
      },
    });
  }

  async listForUser(userId: string, page = 1, limit = FEED_LIMIT) {
    const { page: p, limit: take, skip } = parsePaginationInput(
      { page, limit },
      { limit: FEED_LIMIT }
    );
    const where = customerNotificationWhere(userId);
    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { ...where, isRead: false } }),
    ]);
    return { ...paginatedResult(items, total, p, take), unreadCount };
  }

  async markRead(userId: string, id: string) {
    return prisma.notification.updateMany({
      where: { id, ...customerNotificationWhere(userId) },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string) {
    return prisma.notification.updateMany({
      where: { ...customerNotificationWhere(userId), isRead: false },
      data: { isRead: true },
    });
  }

  async getForUser(userId: string, id: string) {
    return prisma.notification.findFirst({
      where: { id, ...customerNotificationWhere(userId) },
    });
  }

  async deleteOne(userId: string, id: string) {
    return prisma.notification.deleteMany({
      where: { id, ...customerNotificationWhere(userId) },
    });
  }

  async clearAll(userId: string) {
    return prisma.notification.deleteMany({
      where: customerNotificationWhere(userId),
    });
  }

  async unreadCount(userId: string) {
    return prisma.notification.count({
      where: { ...customerNotificationWhere(userId), isRead: false },
    });
  }
}

export const notificationService = new NotificationService();
