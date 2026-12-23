/**
 * One CeleBusiness merchant write: the vendor-owned booking status that
 * marketplaceBookingService.markInProgress already persists.
 * This does not create payroll, a collection, or a second ledger.
 */

import { CELEBUSINESS_MERCHANT_OPERATION } from "@/lib/ecosystem/celebusiness";

export type VendorBookingStatusWriter = {
  markInProgress: (
    bookingId: string,
    vendorUserId: string
  ) => Promise<{ id: string; status: string }>;
};

export type VendorBookingStatusResult = {
  persisted: true;
  operation: typeof CELEBUSINESS_MERCHANT_OPERATION.id;
  model: typeof CELEBUSINESS_MERCHANT_OPERATION.model;
  bookingId: string;
  status: typeof CELEBUSINESS_MERCHANT_OPERATION.resultingStatus;
  movesMoney: false;
  payroll: false;
  merchantCollection: false;
};

async function existingVendorBookingWriter(): Promise<VendorBookingStatusWriter> {
  const { marketplaceBookingService } = await import(
    "@/services/marketplace/marketplace-booking.service"
  );
  return {
    markInProgress: async (bookingId, vendorUserId) => {
      const row = await marketplaceBookingService.markInProgress(bookingId, vendorUserId);
      return { id: row.id, status: row.status };
    },
  };
}

export async function startVendorOwnedBooking(
  bookingId: string,
  vendorUserId: string,
  writer?: VendorBookingStatusWriter
): Promise<VendorBookingStatusResult> {
  if (!bookingId.trim() || !vendorUserId.trim()) {
    throw new Error("Booking and vendor user are required.");
  }

  const impl = writer ?? (await existingVendorBookingWriter());
  const booking = await impl.markInProgress(bookingId, vendorUserId);
  if (booking.status !== CELEBUSINESS_MERCHANT_OPERATION.resultingStatus) {
    throw new Error("Vendor booking status writer returned an unexpected status.");
  }

  return {
    persisted: true,
    operation: CELEBUSINESS_MERCHANT_OPERATION.id,
    model: CELEBUSINESS_MERCHANT_OPERATION.model,
    bookingId: booking.id,
    status: CELEBUSINESS_MERCHANT_OPERATION.resultingStatus,
    movesMoney: false,
    payroll: false,
    merchantCollection: false,
  };
}
