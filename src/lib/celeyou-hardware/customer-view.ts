import { CUSTOMER_MILESTONE_LABELS } from "./state-machine";
import type { HardwareOrder } from "./types";

/** Customer-safe tracking payload. No internal ids, staff notes, or provider errors. */
export function customerOrderView(order: HardwareOrder) {
  return {
    reference: order.reference,
    kind: order.kind,
    paymentState: order.paymentState,
    fulfillmentState: order.fulfillmentState,
    milestone: CUSTOMER_MILESTONE_LABELS[order.fulfillmentState],
    currency: order.currency,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    deliveryMinor: order.deliveryMinor,
    taxMinor: order.taxMinor,
    totalMinor: order.totalMinor,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    deliveryMethodId: order.deliveryMethodId,
    address: order.address
      ? {
          recipientName: order.address.recipientName,
          region: order.address.region,
          city: order.address.city,
          town: order.address.town,
          landmark: order.address.landmark,
          ghanaPostGps: order.address.ghanaPostGps,
        }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      sku: item.sku,
      quantity: item.quantity,
      finishId: item.finishId,
      fulfillment: item.fulfillment,
      activation: item.activation,
      personalization: item.personalization
        ? {
            displayName: item.personalization.displayName,
            title: item.personalization.title,
            company: item.personalization.company,
            cardholderName: item.personalization.cardholderName,
            photoUrl: item.personalization.photoUrl,
            logoUrl: item.personalization.logoUrl,
          }
        : null,
      artworkApproved: Boolean(item.artwork.at(-1)?.customerApprovedAt),
      artworkVersion: item.artwork.at(-1)?.version ?? null,
      artwork: item.artwork.at(-1)
        ? {
            version: item.artwork.at(-1)!.version,
            frontPreview: item.artwork.at(-1)!.frontPreview,
            backPreview: item.artwork.at(-1)!.backPreview,
            qrDestination: item.artwork.at(-1)!.qrDestination,
            nfcDestination: item.artwork.at(-1)!.nfcDestination,
            qrReadable: item.artwork.at(-1)!.qrReadable,
            approved: Boolean(item.artwork.at(-1)!.customerApprovedAt),
          }
        : null,
    })),
    shipments: order.shipments.map((shipment) => ({
      state: shipment.state,
      trackingNumber: shipment.trackingNumber,
      courierName: shipment.courierName,
      estimateLabel: shipment.estimateLabel,
      courierConfirmed: shipment.courierConfirmed,
      liveGps: false as const,
      events: shipment.events.filter((event) => event.verified || event.label.startsWith("Estimate")),
    })),
    returnEligible:
      order.fulfillmentState === "DELIVERED" ||
      order.fulfillmentState === "ACTIVATION_PENDING" ||
      order.fulfillmentState === "ACTIVATED",
    activationInstructions:
      order.fulfillmentState === "ACTIVATION_PENDING" || order.fulfillmentState === "DELIVERED"
        ? "Use the one-time activation code from your delivery pack, or tap the device while signed in as the owner. A serial number or profile QR alone is not proof of ownership."
        : null,
  };
}
