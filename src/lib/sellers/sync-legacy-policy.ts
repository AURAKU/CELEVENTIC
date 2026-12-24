import { prisma } from "@/lib/prisma";
import type { CommissionAgreementSnapshot } from "@/lib/creators/commission";

/**
 * When admin changes a category policy, keep the existing vendor and ticket
 * stores in sync so those rails keep a single rate without a second ledger.
 */
export async function syncCategoryPolicyToLegacyStores(agreement: CommissionAgreementSnapshot): Promise<void> {
  const percent = agreement.platformShareBps / 100;
  try {
    if (agreement.businessCategory === "VENDOR_SERVICE" || agreement.businessCategory === "SERVICE_BOOKING") {
      await prisma.marketplaceCommissionRule.upsert({
        where: { key: "global" },
        update: { commissionPercent: percent, isActive: agreement.isActive },
        create: {
          key: "global",
          label: "Global marketplace commission",
          commissionPercent: percent,
          isActive: agreement.isActive,
        },
      });
    }
    if (agreement.businessCategory === "EVENT_TICKET") {
      await prisma.adminSetting.upsert({
        where: { key: "pricing.ticket_commission" },
        update: { value: { percent } },
        create: { key: "pricing.ticket_commission", value: { percent }, category: "pricing" },
      });
    }
  } catch {
    // Isolated databases may not have these tables yet.
  }
}
