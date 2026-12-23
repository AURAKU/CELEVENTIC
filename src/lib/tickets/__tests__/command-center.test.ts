import test from "node:test";
import assert from "node:assert/strict";
import { buildTicketCommandCenter, discountFromChargedPrice, gateCounts, salesChannelsFromOrders } from "../command-center";

test("command center keeps sales separate from unset fees and merchant balance", () => {
  const snapshot = buildTicketCommandCenter({
    grossSales: 200,
    refundedSales: 50,
    discountAmount: 20,
    pendingPaymentAmount: 30,
    pendingPaymentCount: 1,
    cancelledOrderCount: 2,
    expiredOrderCount: 1,
    successfulCollections: 200,
    refundRequiredCases: 1,
    issuedAdmissions: 4,
    activeReservations: 1,
    checkedInGuests: 1,
    classPerformance: [
      { name: "VIP", offerClass: "VIP", sold: 2, capacity: 10, remaining: 8 },
      { name: "Gate", offerClass: "GENERAL_ADMISSION", sold: 2, capacity: null, remaining: null },
    ],
    salesOverTime: [{ day: "2026-12-12", amount: 200, orders: 2 }],
    gateActivity: [{ gate: "North", scans: 3 }],
    salesChannels: salesChannelsFromOrders([{ promoCode: null }, { promoCode: "RADIO" }]),
    salesChannelsComplete: true,
    issuedAdmissionsComplete: true,
  });

  assert.equal(snapshot.netSales, 150);
  assert.equal(snapshot.cancelledOrderCount, 2);
  assert.equal(snapshot.expiredOrderCount, 1);
  assert.equal(snapshot.discounts, 20);
  assert.equal(snapshot.attendanceRate, 0.25);
  assert.equal(snapshot.remainingInventory, null);
  assert.equal(snapshot.fees, null);
  assert.equal(snapshot.merchantBalance, null);
  assert.equal(snapshot.pendingSettlement, null);
  assert.equal(snapshot.salesChannels.find((row) => row.channel === "direct")?.orders, 1);
  assert.equal(snapshot.salesChannels.find((row) => row.channel === "RADIO")?.orders, 1);
  assert.equal(snapshot.gateActivity[0]?.gate, "North");
  assert.equal(snapshot.gateActivity[0]?.scans, 3);
  assert.equal("commission" in snapshot, false);
});

test("each admitted credential counts once at its gate", () => {
  const rows = gateCounts([
    { gate: "North", qrCodeId: "qr-1" },
    { gate: "North", qrCodeId: "qr-1" },
    { gate: "  ", qrCodeId: "qr-2" },
    { gate: null, qrCodeId: null },
  ]);
  assert.equal(rows.find((row) => row.gate === "North")?.scans, 1);
  assert.equal(rows.find((row) => row.gate === "unspecified")?.scans, 1);
});

test("a class with a known capacity reports remaining seats", () => {
  const snapshot = buildTicketCommandCenter({
    grossSales: 0,
    refundedSales: 0,
    discountAmount: discountFromChargedPrice(100, 2, 150),
    pendingPaymentAmount: 0,
    pendingPaymentCount: 0,
    cancelledOrderCount: 0,
    expiredOrderCount: 0,
    successfulCollections: 0,
    refundRequiredCases: 0,
    issuedAdmissions: 0,
    activeReservations: 0,
    checkedInGuests: 0,
    classPerformance: [{ name: "Regular", offerClass: "GENERAL_ADMISSION", sold: 2, capacity: 10, remaining: 8 }],
    salesOverTime: [],
    gateActivity: [],
    salesChannels: [],
    salesChannelsComplete: true,
    issuedAdmissionsComplete: true,
  });
  assert.equal(snapshot.discounts, 50);
  assert.equal(snapshot.remainingInventory, 8);
  assert.equal(snapshot.attendanceRate, null);
});
