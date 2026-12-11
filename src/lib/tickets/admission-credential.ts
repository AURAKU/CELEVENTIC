/**
 * CelePass admission read.
 * Ticket seat holds and pending order reservations already expire.
 * This path only returns status and event id already stored for a ticket
 * the user owns. It never mints, rotates, or returns a QR secret.
 */

export const CELEPASS_PRODUCT_ID = "celepass" as const;
export const CELEPASS_DASHBOARD_PATH = "/dashboard/tickets";

export type StoredTicketAdmission = {
  id: string;
  status: string;
  eventId: string;
  userId: string | null;
  organizerId: string | null;
  organizationMemberIds?: readonly string[];
  orderUserIds?: readonly (string | null)[];
  /** Already stored on Ticket or QrCode. Never copied into the result. */
  qrToken?: string | null;
};

export type CelePassAdmissionCredential = {
  status: string;
  eventId: string;
};

export type TicketAdmissionLoader = (
  userId: string,
  ticketId: string
) => Promise<StoredTicketAdmission | null>;

function ownsTicket(userId: string, ticket: StoredTicketAdmission): boolean {
  if (ticket.userId === userId) return true;
  if (ticket.orderUserIds?.some((id) => id === userId)) return true;
  if (ticket.userId) return false;
  if (ticket.organizerId === userId) return true;
  return ticket.organizationMemberIds?.includes(userId) ?? false;
}

/**
 * Given an existing ticket id, return the admission fields already stored
 * when that ticket belongs to the user. A missing or unowned ticket returns null.
 */
export async function readCelePassAdmissionCredential(
  userId: string,
  ticketId: string,
  load: TicketAdmissionLoader
): Promise<CelePassAdmissionCredential | null> {
  const ownerId = userId.trim();
  const id = ticketId.trim();
  if (!ownerId || !id) return null;

  const ticket = await load(ownerId, id);
  if (!ticket || ticket.id !== id) return null;
  if (!ticket.status || !ticket.eventId) return null;
  if (!ownsTicket(ownerId, ticket)) return null;

  return { status: ticket.status, eventId: ticket.eventId };
}
