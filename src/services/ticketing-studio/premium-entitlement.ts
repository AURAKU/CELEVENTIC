import { prisma } from "@/lib/prisma";
import { TicketPublishingError } from "@/lib/ticketing-publishing/errors";
import { isPremiumTemplateId } from "@/lib/ticketing-studio/catalog";
import type { EditorSnapshot } from "@/lib/ticketing-studio/model";
import { assertPremiumDesignEntitlement, readIssuanceEntitled } from "@/lib/tickets/sales-activation";

function designTemplateCandidates(snapshot: EditorSnapshot): string[] {
  const ids = [snapshot.templateKind, snapshot.schema?.template_id];
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0))];
}

/**
 * A premium Ticket Design Studio template can be applied or published only when
 * the organizer already has the existing entitlement. The check is unchanged:
 * a template purchase, an event package with ticket capacity, or an authorized
 * issuance flag. No price or fee is chosen here.
 */
export async function assertOrganizerCanPublishDesign(userId: string, snapshot: EditorSnapshot) {
  const candidates = designTemplateCandidates(snapshot);
  const stored = candidates.length
    ? await prisma.designTemplate.findMany({
        where: {
          id: { in: candidates },
          isPremium: true,
          OR: [{ productType: "TICKET" }, { supportsTicket: true }],
        },
        select: { id: true },
      })
    : [];
  const premiumTemplateIds = [
    ...new Set([...candidates.filter((id) => isPremiumTemplateId(id)), ...stored.map((row) => row.id)]),
  ];
  if (premiumTemplateIds.length === 0) return;

  const [purchases, packaged, flagged] = await Promise.all([
    prisma.templatePurchase.findMany({
      where: { userId, templateId: { in: premiumTemplateIds } },
      select: { templateId: true },
    }),
    prisma.event.findFirst({
      where: { organizerId: userId, package: { ticketLimit: { gt: 0 } } },
      select: { package: { select: { ticketLimit: true } } },
    }),
    prisma.ticket.findMany({
      where: { event: { organizerId: userId }, eligibilityJson: { contains: "issuanceEntitled" } },
      select: { eligibilityJson: true },
      take: 20,
    }),
  ]);

  try {
    assertPremiumDesignEntitlement({
      premiumTemplateIds,
      purchasedTemplateIds: purchases.map((row) => row.templateId),
      packageTicketLimit: packaged?.package?.ticketLimit ?? null,
      issuanceEntitled: flagged.some((row) => readIssuanceEntitled(row.eligibilityJson)),
    });
  } catch (error) {
    throw new TicketPublishingError(error instanceof Error ? error.message : "Premium ticket design is not entitled");
  }
}
