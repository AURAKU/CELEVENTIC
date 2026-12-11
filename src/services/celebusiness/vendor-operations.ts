/**
 * Read model for the signed-in vendor's existing commercial records.
 * Looks up the vendor by user id and returns only that vendor's active
 * services and latest bookings. It does not create a vendor, change a
 * booking status, collect money, or run payroll.
 */

import {
  CELEBUSINESS_ONBOARDING_PATH,
  CELEBUSINESS_OPERATIONS_PATH,
} from "@/lib/ecosystem/celebusiness";

export type VendorOperationsIdentity = {
  id: string;
  businessName: string;
};

/** Fields already stored on VendorBooking that are safe to show the owner. */
export type VendorBookingLabelSource = {
  id: string;
  status: string;
  serviceName?: string | null;
  eventType?: string | null;
};

export interface CeleBusinessOperationsRepository {
  /** Existing vendor lookup by the session user id. Null when no profile exists. */
  findVendorByUserId(userId: string): Promise<VendorOperationsIdentity | null>;
  countActiveServices(vendorId: string): Promise<number>;
  listLatestBookings(vendorId: string): Promise<VendorBookingLabelSource[]>;
}

export type CeleBusinessBookingView = {
  id: string;
  status: string;
  label: string | null;
};

export type CeleBusinessOperationsRead = {
  hasVendor: boolean;
  businessName: string | null;
  activeServiceCount: number;
  bookings: CeleBusinessBookingView[];
  onboardingPath: typeof CELEBUSINESS_ONBOARDING_PATH;
  operationsPath: typeof CELEBUSINESS_OPERATIONS_PATH;
  movesMoney: false;
  payroll: false;
  merchantCollection: false;
  createsVendor: false;
};

function honesty(): Pick<
  CeleBusinessOperationsRead,
  "onboardingPath" | "operationsPath" | "movesMoney" | "payroll" | "merchantCollection" | "createsVendor"
> {
  return {
    onboardingPath: CELEBUSINESS_ONBOARDING_PATH,
    operationsPath: CELEBUSINESS_OPERATIONS_PATH,
    movesMoney: false,
    payroll: false,
    merchantCollection: false,
    createsVendor: false,
  };
}

function presentText(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 ? text : null;
}

/** Service name, then event type. Amounts, notes, and contact fields are never labels. */
export function publicBookingLabel(row: VendorBookingLabelSource): string | null {
  return presentText(row.serviceName) ?? presentText(row.eventType);
}

function toBookingView(row: VendorBookingLabelSource): CeleBusinessBookingView | null {
  const id = presentText(row.id);
  const status = presentText(row.status);
  if (!id || !status) return null;
  return { id, status, label: publicBookingLabel(row) };
}

function emptyRead(): CeleBusinessOperationsRead {
  return {
    hasVendor: false,
    businessName: null,
    activeServiceCount: 0,
    bookings: [],
    ...honesty(),
  };
}

export async function readCeleBusinessOperations(
  userId: string,
  repo: CeleBusinessOperationsRepository
): Promise<CeleBusinessOperationsRead> {
  const actor = presentText(userId);
  if (!actor) {
    throw new Error("A signed-in user is required.");
  }

  const vendor = await repo.findVendorByUserId(actor);
  if (!vendor) return emptyRead();

  const vendorId = presentText(vendor.id);
  if (!vendorId) {
    throw new Error("Vendor lookup returned an invalid id.");
  }

  const [activeServiceCount, rows] = await Promise.all([
    repo.countActiveServices(vendorId),
    repo.listLatestBookings(vendorId),
  ]);

  if (!Number.isInteger(activeServiceCount) || activeServiceCount < 0) {
    throw new Error("Active service count is invalid.");
  }

  return {
    hasVendor: true,
    businessName: presentText(vendor.businessName),
    activeServiceCount,
    bookings: rows.flatMap((row) => {
      const view = toBookingView(row);
      return view ? [view] : [];
    }),
    ...honesty(),
  };
}
