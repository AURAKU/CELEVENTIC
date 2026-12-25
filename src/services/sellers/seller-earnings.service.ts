import { prisma } from "@/lib/prisma";
import { resolveEarningStatus } from "@/lib/creators/commission";
import { CREATOR_LIVE_PAYOUTS_ENABLED } from "@/lib/creators/payout";
import { assembleSellerEarnings, type SellerCategoryInput, type SellerEarningsOverview } from "@/lib/sellers/earnings";
import { ghsToMinorSafe } from "@/lib/sellers/money";

function decimalToMinor(value: unknown): number {
  return ghsToMinorSafe(value);
}

export class SellerEarningsService {
  async overview(userId: string, now = new Date()): Promise<SellerEarningsOverview> {
    const [creator, vendor, tickets] = await Promise.all([
      this.creatorTemplate(userId, now),
      this.vendorAndBookings(userId),
      this.ticketProceeds(userId),
    ]);
    return assembleSellerEarnings(
      [
        creator,
        vendor.vendor,
        vendor.bookings,
        tickets,
        {
          category: "MERCHANT_PRODUCT",
          recordedMinor: 0,
          honestyNote:
            "CeleMarket product checkout is unpaid or sandbox. Sandbox settlement is not live money and is excluded here.",
        },
        {
          category: "WHOLESALE",
          recordedMinor: 0,
          honestyNote: "Wholesale transactions are not live. Policy exists for admin configuration only.",
        },
      ],
      creator.currency
    );
  }

  private async creatorTemplate(userId: string, now: Date): Promise<SellerCategoryInput & { currency: string }> {
    try {
      const earnings = await prisma.creatorEarning.findMany({ where: { creatorUserId: userId } });
      const resolved = earnings.map((row) => ({
        ...row,
        status: resolveEarningStatus({
          reversed: Boolean(row.reversedAt) || row.status === "REVERSED",
          reserved: row.reserved,
          availableAt: row.availableAt,
          now,
          withdrawalsEnabled: CREATOR_LIVE_PAYOUTS_ENABLED,
        }),
      }));
      const live = resolved.filter((row) => row.status !== "REVERSED");
      const sum = (status: string) =>
        live.filter((row) => row.status === status).reduce((acc, row) => acc + row.amountMinor, 0);
      return {
        category: "CREATOR_TEMPLATE",
        recordedMinor: live.reduce((acc, row) => acc + row.amountMinor, 0),
        pendingMinor: sum("PENDING"),
        availableMinor: sum("AVAILABLE") + sum("WITHDRAWABLE"),
        transactionCount: live.length,
        currency: live[0]?.currency ?? "GHS",
      };
    } catch {
      return { category: "CREATOR_TEMPLATE", recordedMinor: 0, currency: "GHS" };
    }
  }

  private async vendorAndBookings(userId: string): Promise<{ vendor: SellerCategoryInput; bookings: SellerCategoryInput }> {
    const empty = (category: "VENDOR_SERVICE" | "SERVICE_BOOKING"): SellerCategoryInput => ({
      category,
      recordedMinor: 0,
      transactionCount: 0,
    });
    try {
      const vendors = await prisma.vendor.findMany({ where: { userId }, select: { id: true } });
      const vendorIds = vendors.map((row) => row.id);
      if (vendorIds.length === 0) return { vendor: empty("VENDOR_SERVICE"), bookings: empty("SERVICE_BOOKING") };

      const [payouts, bookings] = await Promise.all([
        prisma.vendorPayout.findMany({ where: { vendorId: { in: vendorIds } } }),
        prisma.vendorBooking.findMany({
          where: { vendorId: { in: vendorIds }, deletedAt: null },
          select: { id: true, agreedAmount: true, platformCommission: true, status: true, currency: true },
        }),
      ]);
      const payoutMinor = payouts.reduce((acc, row) => acc + decimalToMinor(row.amount), 0);
      const bookingNetMinor = bookings.reduce((acc, row) => {
        const agreed = decimalToMinor(row.agreedAmount);
        const commission = decimalToMinor(row.platformCommission);
        return acc + Math.max(0, agreed - commission);
      }, 0);
      return {
        vendor: {
          category: "VENDOR_SERVICE",
          recordedMinor: payoutMinor,
          transactionCount: payouts.length,
        },
        bookings: {
          category: "SERVICE_BOOKING",
          recordedMinor: bookingNetMinor,
          transactionCount: bookings.length,
        },
      };
    } catch {
      return { vendor: empty("VENDOR_SERVICE"), bookings: empty("SERVICE_BOOKING") };
    }
  }

  private async ticketProceeds(userId: string): Promise<SellerCategoryInput> {
    try {
      const events = await prisma.event.findMany({
        where: { organizerId: userId },
        select: { id: true },
      });
      const eventIds = events.map((row) => row.id);
      if (eventIds.length === 0) return { category: "EVENT_TICKET", recordedMinor: 0, transactionCount: 0 };

      const accounts = await prisma.eventWalletAccount.findMany({
        where: { eventId: { in: eventIds }, book: "TICKET" },
        select: {
          lifetimeTicketGrossMinor: true,
          lifetimeTicketCommissionMinor: true,
          ticketSaleCount: true,
        },
      });
      const recordedMinor = accounts.reduce(
        (acc, row) => acc + Math.max(0, row.lifetimeTicketGrossMinor - row.lifetimeTicketCommissionMinor),
        0
      );
      const transactionCount = accounts.reduce((acc, row) => acc + row.ticketSaleCount, 0);
      return {
        category: "EVENT_TICKET",
        recordedMinor,
        transactionCount,
      };
    } catch {
      return { category: "EVENT_TICKET", recordedMinor: 0, transactionCount: 0 };
    }
  }
}

export const sellerEarningsService = new SellerEarningsService();
