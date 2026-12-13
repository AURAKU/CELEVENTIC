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
  cancelledOrderCount: number;
  expiredOrderCount: number;
  successfulCollections: number;
  refundRequiredCases: number;
  issuedAdmissions: number;
  activeReservations: number;
  checkedInGuests: number;
  /** Whole-event inventory when classPerformance is only the current page. */
  remainingInventory?: number | null;
  classPerformance: TicketClassPerformance[];
  /** Current page of sales days. Whole-event revenue stays on grossSales. */
  salesOverTime: { day: string; amount: number; orders: number }[];
  gateActivity: { gate: string; scans: number }[];
  salesChannels: { channel: string; orders: number }[];
  salesChannelsComplete: boolean;
  issuedAdmissionsComplete: boolean;
}

/** Remaining seats across every class. An unlimited class keeps the total open. */
export function remainingTicketInventory(
  groups: { maxQuantity: number | null; soldCount: number; count: number }[]
): number | null {
  if (groups.some((row) => row.maxQuantity == null)) return null;
  return groups.reduce(
    (sum, row) => sum + Math.max(0, (row.maxQuantity ?? 0) - row.soldCount) * Math.max(0, row.count),
    0
  );
}

export function buildTicketCommandCenter(input: TicketCommandCenterInput) {
  const remainingInventory =
    input.remainingInventory !== undefined
      ? input.remainingInventory
      : input.classPerformance.some((row) => row.capacity == null)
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
    cancelledOrderCount: input.cancelledOrderCount,
    expiredOrderCount: input.expiredOrderCount,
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
    salesChannels: input.salesChannels,
    salesChannelsComplete: input.salesChannelsComplete,
    merchantBalance: null,
    pendingSettlement: null,
    fees: null,
  };
}

/** One admitted credential counts once, at the gate recorded on its valid scan. */
export function gateCounts(rows: { gate: string | null; qrCodeId: string | null }[]): { gate: string; scans: number }[] {
  const counts = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!row.qrCodeId) continue;
    const gate = row.gate?.trim() || "unspecified";
    const seen = counts.get(gate) ?? new Set<string>();
    seen.add(row.qrCodeId);
    counts.set(gate, seen);
  }
  return [...counts.entries()]
    .map(([gate, seen]) => ({ gate, scans: seen.size }))
    .sort((left, right) => right.scans - left.scans || left.gate.localeCompare(right.gate))
    .slice(0, 20);
}

/** Orders with no promo code are direct. A code is reported as itself, with no commission rate. */
export function salesChannelsFromOrders(orders: { promoCode: string | null }[]): { channel: string; orders: number }[] {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const code = order.promoCode?.trim();
    const channel = code ? code : "direct";
    counts.set(channel, (counts.get(channel) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([channel, orderCount]) => ({ channel, orders: orderCount }))
    .sort((left, right) => right.orders - left.orders || left.channel.localeCompare(right.channel));
}

export function discountFromChargedPrice(listPrice: number, quantity: number, charged: number): number {
  const list = listPrice * quantity;
  if (!Number.isFinite(list) || !Number.isFinite(charged)) return 0;
  return Math.max(0, list - charged);
}
