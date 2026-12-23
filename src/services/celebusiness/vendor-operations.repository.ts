/**
 * Prisma reads for CeleBusiness operations.
 * Vendor identity uses vendorProfileService.getByUserId (findFirst by session user id).
 * Services and bookings are then limited to that vendor id. This file does not insert,
 * update, or delete, and it does not select payment amounts.
 */

import { prisma } from "@/lib/prisma";
import { vendorProfileService } from "@/services/vendor-os/vendor-profile.service";
import type { CeleBusinessOperationsRepository } from "@/services/celebusiness/vendor-operations";

const LATEST_BOOKINGS = 8;

export function createPrismaCeleBusinessOperationsRepository(): CeleBusinessOperationsRepository {
  return {
    async findVendorByUserId(userId) {
      const vendor = await vendorProfileService.getByUserId(userId);
      if (!vendor) return null;
      return { id: vendor.id, businessName: vendor.businessName };
    },

    async countActiveServices(vendorId) {
      return prisma.vendorService.count({
        where: { vendorId, isActive: true },
      });
    },

    async listLatestBookings(vendorId) {
      const rows = await prisma.vendorBooking.findMany({
        where: { vendorId, deletedAt: null },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take: LATEST_BOOKINGS,
        select: {
          id: true,
          status: true,
          serviceName: true,
          eventType: true,
        },
      });
      return rows.map((row) => ({
        id: row.id,
        status: row.status,
        serviceName: row.serviceName,
        eventType: row.eventType,
      }));
    },
  };
}
