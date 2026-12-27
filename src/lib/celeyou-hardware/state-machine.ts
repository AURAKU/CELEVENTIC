import type { FulfillmentState, HardwarePaymentState } from "./types";

const TRANSITIONS: Record<FulfillmentState, readonly FulfillmentState[]> = {
  ORDER_RECEIVED: ["PAYMENT_PENDING", "CANCELLED"],
  PAYMENT_PENDING: ["PAYMENT_CONFIRMED", "PAYMENT_FAILED", "CANCELLED"],
  PAYMENT_CONFIRMED: ["PERSONALIZATION_PENDING", "ARTWORK_APPROVED", "PRODUCTION", "CANCELLED"],
  PERSONALIZATION_PENDING: ["ARTWORK_APPROVED", "CANCELLED", "PRODUCTION_EXCEPTION"],
  ARTWORK_APPROVED: ["PRODUCTION", "PRODUCTION_EXCEPTION", "PERSONALIZATION_PENDING"],
  PRODUCTION: ["NFC_PROGRAMMING", "PRODUCTION_EXCEPTION"],
  NFC_PROGRAMMING: ["DEVICE_ASSIGNMENT", "PRODUCTION_EXCEPTION"],
  DEVICE_ASSIGNMENT: ["QC", "PRODUCTION_EXCEPTION"],
  QC: ["READY_FOR_DISPATCH", "PRODUCTION_EXCEPTION"],
  READY_FOR_DISPATCH: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["IN_TRANSIT", "DELIVERY_FAILED"],
  IN_TRANSIT: ["OUT_FOR_DELIVERY", "DELIVERY_FAILED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "DELIVERY_FAILED"],
  DELIVERED: ["ACTIVATION_PENDING", "RETURN_REQUESTED", "WARRANTY_CLAIM"],
  ACTIVATION_PENDING: ["ACTIVATED", "RETURN_REQUESTED", "WARRANTY_CLAIM"],
  ACTIVATED: ["RETURN_REQUESTED", "WARRANTY_CLAIM", "EXCHANGE"],
  CANCELLED: ["REFUNDED"],
  PAYMENT_FAILED: ["PAYMENT_PENDING", "CANCELLED"],
  PRODUCTION_EXCEPTION: ["PRODUCTION", "CANCELLED", "REFUNDED"],
  DELIVERY_FAILED: ["IN_TRANSIT", "RETURNED", "READY_FOR_DISPATCH"],
  RETURN_REQUESTED: ["RETURNED", "EXCHANGE", "ACTIVATED", "DELIVERED"],
  RETURNED: ["REFUNDED", "EXCHANGE"],
  EXCHANGE: ["PRODUCTION", "REFUNDED"],
  REFUNDED: [],
  WARRANTY_CLAIM: ["EXCHANGE", "ACTIVATED", "REFUNDED"],
};

export function canTransitionFulfillment(from: FulfillmentState, to: FulfillmentState): boolean {
  if (from === to) return true;
  return (TRANSITIONS[from] ?? []).includes(to);
}

export function assertFulfillmentTransition(from: FulfillmentState, to: FulfillmentState): void {
  if (!canTransitionFulfillment(from, to)) {
    throw new Error(`Invalid fulfillment transition from ${from} to ${to}.`);
  }
}

export function fulfillmentRequiresConfirmedPayment(state: FulfillmentState): boolean {
  return ![
    "ORDER_RECEIVED",
    "PAYMENT_PENDING",
    "PAYMENT_FAILED",
    "CANCELLED",
    "REFUNDED",
  ].includes(state);
}

export function assertPaymentAllowsFulfillment(
  payment: HardwarePaymentState,
  next: FulfillmentState
): void {
  if (fulfillmentRequiresConfirmedPayment(next) && payment !== "CONFIRMED") {
    throw new Error("Personalization and fulfillment cannot start before payment is confirmed.");
  }
}

export const CUSTOMER_MILESTONE_LABELS: Record<FulfillmentState, string> = {
  ORDER_RECEIVED: "Order received",
  PAYMENT_PENDING: "Payment pending",
  PAYMENT_CONFIRMED: "Payment confirmed",
  PERSONALIZATION_PENDING: "Personalization pending",
  ARTWORK_APPROVED: "Artwork approved",
  PRODUCTION: "In production",
  NFC_PROGRAMMING: "NFC programming",
  DEVICE_ASSIGNMENT: "Device assignment",
  QC: "Quality check",
  READY_FOR_DISPATCH: "Ready for dispatch",
  DISPATCHED: "Dispatched",
  IN_TRANSIT: "In transit",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  ACTIVATION_PENDING: "Activation pending",
  ACTIVATED: "Activated",
  CANCELLED: "Cancelled",
  PAYMENT_FAILED: "Payment failed",
  PRODUCTION_EXCEPTION: "Production exception",
  DELIVERY_FAILED: "Delivery failed",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
  EXCHANGE: "Exchange",
  REFUNDED: "Refunded",
  WARRANTY_CLAIM: "Warranty claim",
};
