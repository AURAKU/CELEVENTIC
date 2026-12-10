import { prisma } from "@/lib/prisma";
import {
  readCelePassAdmissionCredential,
  type StoredTicketAdmission,
} from "@/lib/tickets/admission-credential";

async function loadStoredTicket(
  userId: string,
  ticketId: string
): Promise<StoredTicketAdmission | null> {
  const row = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      status: true,
      eventId: true,
      userId: true,
      orders: {
        where: { userId },
        select: { userId: true },
        take: 1,
      },
      event: {
        select: {
          organizerId: true,
          organization: {
            select: {
              members: {
                where: { userId },
                select: { userId: true },
                take: 1,
              },
            },
          },
        },
      },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    eventId: row.eventId,
    userId: row.userId,
    organizerId: row.event.organizerId,
    organizationMemberIds: row.event.organization?.members.map((member) => member.userId) ?? [],
    orderUserIds: row.orders.flatMap((order) => (order.userId ? [order.userId] : [])),
  };
}

/** CelePass read of an existing ticket. Does not create a QrCode or change qrToken. */
export function loadOwnedCelePassAdmission(userId: string, ticketId: string) {
  return readCelePassAdmissionCredential(userId, ticketId, loadStoredTicket);
}
