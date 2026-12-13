import { prisma } from "@/lib/prisma";
import type { IntelligentHomeSummary } from "@/lib/ecosystem/intelligent-home";

/** Bounded real queries for consumer Intelligent Home — zero fabricated metrics. */
export async function loadIntelligentHomeSummary(
  userId: string,
  displayName: string | null | undefined
): Promise<IntelligentHomeSummary> {
  const [upcomingEventsRaw, invitationCount, ticketOrderCount, unreadMessages, primaryCardRaw, accessoriesRaw] =
    await Promise.all([
      prisma.event
        .findMany({
          where: { organizerId: userId, status: { not: "CANCELLED" } },
          orderBy: { startDate: "asc" },
          take: 5,
          select: { id: true, title: true, startDate: true, status: true },
        })
        .catch(() => []),
      prisma.invitation
        .count({ where: { event: { organizerId: userId } } })
        .catch(() => 0),
      prisma.ticketOrder
        .count({ where: { userId } })
        .catch(() => 0),
      prisma.userMessage
        .count({ where: { recipientId: userId, isRead: false } })
        .catch(() => null),
      prisma.digitalBusinessCard
        .findFirst({
          where: { userId, deletedAt: null },
          orderBy: { updatedAt: "desc" },
          select: { id: true, slug: true, displayName: true },
        })
        .catch(() => null),
      prisma.physicalCard
        .findMany({
          where: { customerUserId: userId },
          take: 10,
          orderBy: { createdAt: "desc" },
          select: { id: true, serialNumber: true, productClass: true, lifecycleStatus: true },
        })
        .catch(() => []),
    ]);

  return {
    firstName: (displayName ?? "Member").trim().split(/\s+/)[0] || "Member",
    upcomingEvents: upcomingEventsRaw.map((e) => ({
      id: e.id,
      title: e.title,
      startDate: e.startDate ? e.startDate.toISOString() : null,
      status: e.status,
    })),
    invitationCount,
    ticketOrderCount,
    unreadMessageCount: unreadMessages,
    primaryCard: primaryCardRaw
      ? {
          id: primaryCardRaw.id,
          slug: primaryCardRaw.slug,
          displayName: primaryCardRaw.displayName,
          publicUrl: `/u/${primaryCardRaw.slug}`,
        }
      : null,
    registeredAccessories: accessoriesRaw,
  };
}
