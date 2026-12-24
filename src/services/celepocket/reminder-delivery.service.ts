/**
 * In-app reminder delivery for CelePocket tasks.
 * This is not a push provider and not a wake-word listener.
 */

import { notificationService } from "@/services/notifications/notification.service";
import { prisma } from "@/lib/prisma";
import { celePocketTaskService } from "@/services/celepocket/task.service";

const TYPE = "CELEPOCKET_REMINDER";

export async function deliverDueCelePocketReminders(userId: string, now = new Date()) {
  const preference = await prisma.celePocketPreference.findUnique({
    where: { userId },
    select: { notificationsEnabled: true },
  });
  if (!preference?.notificationsEnabled) {
    return {
      delivered: 0,
      skipped: "notifications_disabled" as const,
      push: false,
      remoteModelRan: false,
    };
  }

  const due = await celePocketTaskService.dueReminders(userId, now, 15);
  let delivered = 0;
  for (const task of due) {
    const link = `/dashboard/celepocket?task=${encodeURIComponent(task.id)}`;
    const existing = await prisma.notification.findFirst({
      where: { userId, type: TYPE, link },
      select: { id: true },
    });
    if (existing) continue;
    await notificationService.notify(userId, {
      title: "CelePocket reminder",
      message: task.title,
      type: TYPE,
      link,
    });
    delivered += 1;
  }

  return { delivered, skipped: null, push: false, remoteModelRan: false };
}
