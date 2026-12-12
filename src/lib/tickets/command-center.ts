/**
 * Command-center figures from records the caller already loaded.
 * Merchant balance and settlement stay null until a ledger account is linked.
 * Fees stay null until an approved fee schedule exists.
 */

export interface TicketClassPerformance {
  name: string;
  offerClass: string;
  sold: number;
  capacity: number | null;
  remaining: number | null;
}

export interface TicketCommandCenterInput {
  grossSales: number;
  refundedSales: number;
  discountAmount: number;
  pendingPaymentAmount: number;
  pendingPaymentCount: number;
  successfulCollections: number;
  refundRequiredCases: number;
  issuedAdmissions: number;
  activeReservations: number;
  checkedInGuests: number;
  classPerformance: TicketClassPerformance[];
  salesOverTime: { day: string; amount: number; orders: number }[];
  gateActivity: { gate: string; scans: number }[];
  directOrders: number;
  issuedAdmissionsComplete: boolean;
}

export function buildTicketCommandCenter(input: TicketCommandCenterInput) {
  const remainingInventory = input.classPerformance.some((row) => row.capacity == null)
    ? null
    : input.classPerformance.reduce((sum, row) => sum + (row.remaining ?? 0), 0);
  const attendanceRate =
    input.issuedAdmissions > 0 ? input.checkedInGuests / input.issuedAdmissions : null;

  return {
    grossSales: input.grossSales,
    discounts: input.discountAmount,
    refunds: input.refundedSales,
    netSales: input.grossSales - input.refundedSales,
    pendingPayments: input.pendingPaymentAmount,
    pendingPaymentCount: input.pendingPaymentCount,
    successfulCollections: input.successfulCollections,
    refundRequiredCases: input.refundRequiredCases,
    issuedAdmissions: input.issuedAdmissions,
    issuedAdmissionsComplete: input.issuedAdmissionsComplete,
    remainingInventory,
    activeReservations: input.activeReservations,
    checkedInGuests: input.checkedInGuests,
    attendanceRate,
    classPerformance: input.classPerformance,
    salesOverTime: input.salesOverTime,
    gateActivity: input.gateActivity,
    salesChannels: [{ channel: "direct", orders: input.directOrders }],
    merchantBalance: null,
    pendingSettlement: null,
    fees: null,
  };
}

export function discountFromChargedPrice(listPrice: number, quantity: number, charged: number): number {
  const list = listPrice * quantity;
  if (!Number.isFinite(list) || !Number.isFinite(charged)) return 0;
  return Math.max(0, list - charged);
}
