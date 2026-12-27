import { randomUUID } from "node:crypto";
import { advertisedCapabilities, assertNoUnsupportedAdvertising } from "@/lib/celeyou-hardware/capabilities";
import { canReserve, resolveAvailability } from "@/lib/celeyou-hardware/availability";
import { hashSecret, publicOrderReference, randomToken, secretsMatch } from "@/lib/celeyou-hardware/crypto";
import { customerOrderView } from "@/lib/celeyou-hardware/customer-view";
import { quoteHardwareCart } from "@/lib/celeyou-hardware/pricing";
import {
  assertFulfillmentTransition,
  assertPaymentAllowsFulfillment,
} from "@/lib/celeyou-hardware/state-machine";
import { ID1_ARTWORK, validateArtworkMapping } from "@/lib/celeyou-hardware/artwork";
import type {
  AfterSalesCase,
  CartPersonalization,
  DeliveryAddress,
  FulfillmentState,
  HardwareCart,
  HardwareCommerceStoreData,
  HardwareOrder,
  HardwareProduct,
  OwnedDevice,
} from "@/lib/celeyou-hardware/types";
import { withHardwareStore, type HardwareStore } from "./store";

function nowIso() {
  return new Date().toISOString();
}

function productById(data: HardwareCommerceStoreData, id: string) {
  return data.products.find((row) => row.id === id || row.slug === id || row.sku === id) ?? null;
}

function bucketFor(data: HardwareCommerceStoreData, productId: string) {
  return data.inventory.find((row) => row.productId === productId);
}

function notify(
  data: HardwareCommerceStoreData,
  orderId: string,
  kind: string,
  body: string
) {
  data.notifications.push({
    id: randomUUID(),
    orderId,
    channel: "in_app",
    kind,
    body,
    delivered: true,
    reasonIfSkipped: null,
    createdAt: nowIso(),
  });
  data.notifications.push({
    id: randomUUID(),
    orderId,
    channel: "email",
    kind,
    body,
    delivered: false,
    reasonIfSkipped: "Email is recorded only when a mail provider is configured.",
    createdAt: nowIso(),
  });
}

export function listPublicCatalogue(input: {
  q?: string | null;
  category?: string | null;
  availability?: string | null;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const q = (input.q ?? "").trim().toLowerCase();
    const products = data.products
      .filter((product) => product.published)
      .map((product) => {
        const bucket = bucketFor(data, product.id);
        const availability = resolveAvailability(product, bucket);
        return {
          ...product,
          availability,
          availableQty: Math.max(0, (bucket?.onHand ?? 0) - (bucket?.reserved ?? 0)),
          advertisedCapabilities: advertisedCapabilities(product),
          photoNote:
            product.photoUrls.length === 0
              ? "Approved product photography is uploaded by admin. The official CeleYou mark is shown until then."
              : null,
        };
      })
      .filter((product) => (input.category && input.category !== "all" ? product.category === input.category : true))
      .filter((product) =>
        input.availability && input.availability !== "all" ? product.availability === input.availability : true
      )
      .filter((product) =>
        q
          ? `${product.name} ${product.sku} ${product.summary} ${product.category}`.toLowerCase().includes(q)
          : true
      );
    return {
      products,
      categories: [...new Set(data.products.map((row) => row.category))],
      deliveryMethods: data.deliveryMethods.filter((row) => row.active),
      honesty: {
        fabricatedStock: false,
        liveFindMy: false,
        liveCourierGps: false,
        liveMoney: false,
      },
    };
  });
}

export function getPublicProduct(slug: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    const product = productById(data, slug);
    if (!product || !product.published) return null;
    const bucket = bucketFor(data, product.id);
    const related = product.relatedAccessoryIds
      .map((id) => productById(data, id))
      .filter((row): row is HardwareProduct => Boolean(row && row.published));
    return {
      product: {
        ...product,
        availability: resolveAvailability(product, bucket),
        availableQty: Math.max(0, (bucket?.onHand ?? 0) - (bucket?.reserved ?? 0)),
        advertisedCapabilities: advertisedCapabilities(product),
      },
      related: related.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        retailPriceMinor: row.retailPriceMinor,
        availability: resolveAvailability(row, bucketFor(data, row.id)),
      })),
      artwork: ID1_ARTWORK,
    };
  });
}

function cartKey(input: { userId?: string | null; guestToken?: string | null }) {
  if (input.userId) return `user:${input.userId}`;
  if (input.guestToken) return `guest:${hashSecret(input.guestToken)}`;
  return null;
}

function findCart(data: HardwareCommerceStoreData, input: { userId?: string | null; guestToken?: string | null }) {
  if (input.userId) return data.carts.find((row) => row.ownerUserId === input.userId) ?? null;
  if (input.guestToken) {
    const hash = hashSecret(input.guestToken);
    return data.carts.find((row) => row.guestTokenHash === hash) ?? null;
  }
  return null;
}

function ensureCart(
  data: HardwareCommerceStoreData,
  input: { userId?: string | null; guestToken?: string | null }
): HardwareCart {
  const existing = findCart(data, input);
  if (existing) return existing;
  const cart: HardwareCart = {
    id: randomUUID(),
    ownerUserId: input.userId ?? null,
    guestTokenHash: input.guestToken ? hashSecret(input.guestToken) : null,
    items: [],
    promoCode: null,
    deliveryMethodId: "standard",
    updatedAt: nowIso(),
    abandonedNotifiedAt: null,
  };
  data.carts.push(cart);
  return cart;
}

function repriceCart(data: HardwareCommerceStoreData, cart: HardwareCart) {
  for (const item of cart.items) {
    const product = productById(data, item.productId);
    if (!product) throw new Error("A cart product is missing.");
    item.unitPriceMinor = product.retailPriceMinor;
  }
  const promo = cart.promoCode
    ? data.promos.find((row) => row.code.toLowerCase() === cart.promoCode!.toLowerCase()) ?? null
    : null;
  const delivery = cart.deliveryMethodId
    ? data.deliveryMethods.find((row) => row.id === cart.deliveryMethodId) ?? null
    : null;
  return quoteHardwareCart({
    items: cart.items,
    products: data.products,
    promo,
    delivery,
    taxPercent: data.settings.taxPercent,
  });
}

export function getCart(input: { userId?: string | null; guestToken?: string | null }) {
  return withHardwareStore((store) => {
    const data = store.read();
    const cart = findCart(data, input);
    const deliveryMethods = data.deliveryMethods.filter((row) => row.active);
    if (!cart) {
      return { cart: null, quote: null, deliveryMethods };
    }
    return {
      cart: {
        ...cart,
        items: cart.items.map((item) => {
          const product = productById(data, item.productId);
          return {
            ...item,
            name: product?.name ?? item.productId,
            sku: product?.sku ?? item.productId,
          };
        }),
      },
      quote: cart.items.length ? repriceCart(data, cart) : null,
      deliveryMethods,
    };
  });
}

export function addCartItem(input: {
  userId?: string | null;
  guestToken?: string | null;
  productId: string;
  quantity: number;
  finishId?: string | null;
  personalization?: CartPersonalization | null;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const product = productById(data, input.productId);
    if (!product || !product.published || product.discontinued) {
      throw new Error("That product cannot be added.");
    }
    const availability = resolveAvailability(product, bucketFor(data, product.id));
    if (availability === "out_of_stock" || availability === "discontinued") {
      throw new Error("That product is not available to order.");
    }
    if (product.personalizationRequired && !input.personalization) {
      throw new Error("Personalize this item before adding it to the cart.");
    }
    const cart = ensureCart(data, input);
    cart.items.push({
      id: randomUUID(),
      productId: product.id,
      quantity: Math.max(1, Math.min(500, Math.round(input.quantity))),
      finishId: input.finishId ?? product.finishes[0]?.id ?? null,
      personalization: input.personalization ?? null,
      unitPriceMinor: product.retailPriceMinor,
    });
    cart.updatedAt = nowIso();
    const quote = repriceCart(data, cart);
    store.write(data);
    return { cart, quote };
  });
}

export function updateCart(input: {
  userId?: string | null;
  guestToken?: string | null;
  itemId?: string;
  quantity?: number;
  promoCode?: string | null;
  deliveryMethodId?: string | null;
  removeItemId?: string;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const cart = findCart(data, input);
    if (!cart) throw new Error("Cart not found.");
    if (input.removeItemId) {
      cart.items = cart.items.filter((row) => row.id !== input.removeItemId);
    }
    if (input.itemId && typeof input.quantity === "number") {
      const item = cart.items.find((row) => row.id === input.itemId);
      if (!item) throw new Error("Cart item not found.");
      item.quantity = Math.max(1, Math.min(500, Math.round(input.quantity)));
    }
    if (input.promoCode !== undefined) cart.promoCode = input.promoCode;
    if (input.deliveryMethodId !== undefined) cart.deliveryMethodId = input.deliveryMethodId;
    cart.updatedAt = nowIso();
    const quote = cart.items.length ? repriceCart(data, cart) : null;
    store.write(data);
    return { cart, quote };
  });
}

function reserveStock(data: HardwareCommerceStoreData, order: HardwareOrder) {
  for (const item of order.items) {
    const product = productById(data, item.productId);
    const bucket = bucketFor(data, item.productId);
    if (!product || !bucket) throw new Error("Inventory row missing.");
    if (!canReserve(product, bucket, item.quantity) && resolveAvailability(product, bucket) !== "preorder") {
      throw new Error(`Insufficient stock for ${product.sku}.`);
    }
    if (resolveAvailability(product, bucket) === "available") {
      if (bucket.onHand - bucket.reserved < item.quantity) {
        throw new Error(`Insufficient stock for ${product.sku}.`);
      }
      bucket.reserved += item.quantity;
      data.adjustments.push({
        id: randomUUID(),
        productId: product.id,
        kind: "RESERVE",
        quantity: item.quantity,
        reason: `Reserved for order ${order.reference}`,
        actorUserId: order.customerUserId,
        createdAt: nowIso(),
      });
    }
  }
}

function releaseStock(data: HardwareCommerceStoreData, order: HardwareOrder) {
  for (const item of order.items) {
    const bucket = bucketFor(data, item.productId);
    if (!bucket) continue;
    const release = Math.min(bucket.reserved, item.quantity);
    bucket.reserved -= release;
    data.adjustments.push({
      id: randomUUID(),
      productId: item.productId,
      kind: "RELEASE",
      quantity: release,
      reason: `Released reservation for order ${order.reference}`,
      actorUserId: order.customerUserId,
      createdAt: nowIso(),
    });
  }
}

export function createOrderFromCart(input: {
  userId?: string | null;
  guestToken?: string | null;
  email: string;
  phone?: string | null;
  kind: HardwareOrder["kind"];
  address: DeliveryAddress;
  clientTotalMinor?: number;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const cart = findCart(data, input);
    if (!cart || cart.items.length === 0) throw new Error("Cart is empty.");
    const quote = repriceCart(data, cart);
    if (typeof input.clientTotalMinor === "number" && input.clientTotalMinor !== quote.totalMinor) {
      throw new Error("The order total changed. Refresh checkout and try again.");
    }
    const trackingSecret = randomToken();
    const order: HardwareOrder = {
      id: randomUUID(),
      reference: publicOrderReference(),
      trackingSecretHash: hashSecret(trackingSecret),
      customerUserId: input.userId ?? null,
      guestEmail: input.email.trim().toLowerCase(),
      guestPhone: input.phone?.trim() || null,
      kind: input.kind,
      items: cart.items.map((item) => {
        const product = productById(data, item.productId)!;
        return {
          id: randomUUID(),
          productId: product.id,
          sku: product.sku,
          name: product.name,
          quantity: item.quantity,
          finishId: item.finishId,
          unitPriceMinor: product.retailPriceMinor,
          personalization: item.personalization,
          artwork: [],
          fulfillment: "ORDER_RECEIVED",
          activation: "NOT_READY",
          serialNumber: null,
          nfcPublicToken: null,
          nfcDestinationUrl: null,
          digitalCardId: item.personalization?.digitalCardId ?? null,
          shipmentId: null,
        };
      }),
      paymentState: "UNPAID",
      fulfillmentState: "ORDER_RECEIVED",
      paymentId: null,
      paymentReference: null,
      paymentChannel: "unpaid",
      subtotalMinor: quote.subtotalMinor,
      discountMinor: quote.discountMinor,
      deliveryMinor: quote.deliveryMinor,
      taxMinor: quote.taxMinor,
      totalMinor: quote.totalMinor,
      currency: "GHS",
      promoCode: cart.promoCode,
      deliveryMethodId: cart.deliveryMethodId,
      address: input.address,
      shipments: [],
      reservationIds: [],
      productionQueued: false,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      paidAt: null,
    };
    reserveStock(data, order);
    assertFulfillmentTransition(order.fulfillmentState, "PAYMENT_PENDING");
    order.fulfillmentState = "PAYMENT_PENDING";
    order.paymentState = "PENDING";
    for (const item of order.items) item.fulfillment = "PAYMENT_PENDING";
    data.orders.push(order);
    cart.items = [];
    cart.updatedAt = nowIso();
    notify(data, order.id, "order_received", `Order ${order.reference} was received and is awaiting payment.`);
    store.write(data);
    return { order: customerOrderView(order), trackingSecret, orderId: order.id, totalMinor: order.totalMinor };
  });
}

export function attachPaymentReference(orderId: string, reference: string, paymentId?: string | null) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.id === orderId);
    if (!order) throw new Error("Order not found.");
    order.paymentReference = reference;
    order.paymentId = paymentId ?? order.paymentId;
    order.paymentChannel = "paystack";
    order.updatedAt = nowIso();
    store.write(data);
    return order.reference;
  });
}

export function confirmHardwarePayment(input: {
  orderId?: string;
  paymentReference?: string;
  paymentId?: string | null;
  amountMinor: number;
  currency: string;
  channel: "paystack" | "celewallet_sandbox";
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find(
      (row) =>
        (input.orderId && row.id === input.orderId) ||
        (input.paymentReference && row.paymentReference === input.paymentReference)
    );
    if (!order) throw new Error("Order not found.");
    if (order.paymentState === "CONFIRMED") return customerOrderView(order);
    if (input.currency !== "GHS") throw new Error("Currency mismatch.");
    if (input.amountMinor !== order.totalMinor) throw new Error("Paid amount does not match the order total.");
    assertFulfillmentTransition(order.fulfillmentState, "PAYMENT_CONFIRMED");
    order.paymentState = "CONFIRMED";
    order.paymentChannel = input.channel;
    order.paymentId = input.paymentId ?? order.paymentId;
    order.paidAt = nowIso();
    order.fulfillmentState = "PAYMENT_CONFIRMED";
    const needsPersonalization = order.items.some((item) => {
      const product = productById(data, item.productId);
      return Boolean(product?.personalizationRequired);
    });
    const next: FulfillmentState = needsPersonalization ? "PERSONALIZATION_PENDING" : "ARTWORK_APPROVED";
    assertPaymentAllowsFulfillment(order.paymentState, next);
    assertFulfillmentTransition(order.fulfillmentState, next);
    order.fulfillmentState = next;
    for (const item of order.items) item.fulfillment = next;
    order.updatedAt = nowIso();
    notify(data, order.id, "payment_confirmed", `Payment for order ${order.reference} is confirmed.`);
    if (needsPersonalization) {
      notify(
        data,
        order.id,
        "artwork_approval_required",
        `Approve artwork for order ${order.reference} before production.`
      );
    }
    store.write(data);
    return customerOrderView(order);
  });
}

export function markHardwarePaymentFailed(orderId: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.id === orderId);
    if (!order) throw new Error("Order not found.");
    if (order.paymentState === "CONFIRMED") return customerOrderView(order);
    order.paymentState = "FAILED";
    assertFulfillmentTransition(order.fulfillmentState, "PAYMENT_FAILED");
    order.fulfillmentState = "PAYMENT_FAILED";
    releaseStock(data, order);
    order.updatedAt = nowIso();
    store.write(data);
    return customerOrderView(order);
  });
}

export function saveArtwork(input: {
  orderId: string;
  itemId: string;
  actorUserId: string | null;
  qrDestination: string | null;
  nfcDestination: string | null;
  frontPreview: string;
  backPreview: string;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.id === input.orderId);
    if (!order) throw new Error("Order not found.");
    if (order.paymentState !== "CONFIRMED") {
      throw new Error("Artwork is stored after payment confirmation.");
    }
    const item = order.items.find((row) => row.id === input.itemId);
    if (!item) throw new Error("Order item not found.");
    if (order.fulfillmentState !== "PERSONALIZATION_PENDING" && order.fulfillmentState !== "ARTWORK_APPROVED") {
      throw new Error("Artwork can be revised only before production starts.");
    }
    const mapping = validateArtworkMapping({
      qrDestination: input.qrDestination,
      nfcDestination: input.nfcDestination,
    });
    const version = (item.artwork.at(-1)?.version ?? 0) + 1;
    item.artwork.push({
      version,
      frontPreview: input.frontPreview,
      backPreview: input.backPreview,
      widthMm: ID1_ARTWORK.widthMm,
      heightMm: ID1_ARTWORK.heightMm,
      bleedMm: ID1_ARTWORK.bleedMm,
      safeMarginMm: ID1_ARTWORK.safeMarginMm,
      qrDestination: input.qrDestination,
      nfcDestination: input.nfcDestination,
      qrReadable: mapping.qrReadable,
      customerApprovedAt: null,
      approvedByUserId: null,
    });
    if (order.fulfillmentState === "ARTWORK_APPROVED") {
      assertFulfillmentTransition(order.fulfillmentState, "PERSONALIZATION_PENDING");
      order.fulfillmentState = "PERSONALIZATION_PENDING";
      for (const row of order.items) row.fulfillment = "PERSONALIZATION_PENDING";
    }
    order.updatedAt = nowIso();
    store.write(data);
    return { version, mapping };
  });
}

export function approveArtwork(input: { orderId: string; itemId: string; actorUserId: string }) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.id === input.orderId);
    if (!order) throw new Error("Order not found.");
    if (order.customerUserId && order.customerUserId !== input.actorUserId) {
      throw new Error("Only the order owner can approve artwork.");
    }
    const item = order.items.find((row) => row.id === input.itemId);
    const latest = item?.artwork.at(-1);
    if (!item || !latest) throw new Error("No artwork to approve.");
    if (order.fulfillmentState !== "PERSONALIZATION_PENDING" && order.fulfillmentState !== "ARTWORK_APPROVED") {
      throw new Error("Artwork approval is available only before production starts.");
    }
    if (!latest.qrReadable && item.personalization) {
      throw new Error("QR readability must be verified before approval.");
    }
    if (latest.nfcDestination) {
      const mapping = validateArtworkMapping({
        qrDestination: latest.qrDestination,
        nfcDestination: latest.nfcDestination,
      });
      if (!mapping.nfcSafe) throw new Error(mapping.reasons.join(" ") || "NFC destination is not safe.");
    }
    latest.customerApprovedAt = nowIso();
    latest.approvedByUserId = input.actorUserId;
    const allApproved = order.items.every((row) => {
      const product = productById(data, row.productId);
      if (!product?.personalizationRequired) return true;
      return Boolean(row.artwork.at(-1)?.customerApprovedAt);
    });
    if (allApproved && order.fulfillmentState === "PERSONALIZATION_PENDING") {
      assertFulfillmentTransition(order.fulfillmentState, "ARTWORK_APPROVED");
      order.fulfillmentState = "ARTWORK_APPROVED";
    }
    order.updatedAt = nowIso();
    store.write(data);
    return customerOrderView(order);
  });
}

export function advanceFulfillment(input: {
  orderId: string;
  next: FulfillmentState;
  actorUserId: string;
  verifiedEvent: boolean;
}) {
  return withHardwareStore((store) => {
    if (!input.verifiedEvent) {
      throw new Error("Fulfillment cannot advance without a verified operational event.");
    }
    const data = store.read();
    const order = data.orders.find((row) => row.id === input.orderId);
    if (!order) throw new Error("Order not found.");
    assertPaymentAllowsFulfillment(order.paymentState, input.next);
    if (input.next === "PRODUCTION") {
      const pending = order.items.some((item) => {
        const product = productById(data, item.productId);
        return product?.personalizationRequired && !item.artwork.at(-1)?.customerApprovedAt;
      });
      if (pending) throw new Error("Customer artwork approval is required before production.");
    }
    assertFulfillmentTransition(order.fulfillmentState, input.next);
    order.fulfillmentState = input.next;
    for (const item of order.items) item.fulfillment = input.next;
    if (input.next === "DISPATCHED" || input.next === "IN_TRANSIT" || input.next === "DELIVERED") {
      const method = data.deliveryMethods.find((row) => row.id === order.deliveryMethodId);
      if (order.shipments.length === 0) {
        order.shipments.push({
          id: randomUUID(),
          orderId: order.id,
          itemIds: order.items.map((row) => row.id),
          methodId: order.deliveryMethodId ?? "standard",
          state: input.next === "DELIVERED" ? "DELIVERED" : input.next === "IN_TRANSIT" ? "IN_TRANSIT" : "DISPATCHED",
          trackingNumber: null,
          courierName: method?.courierApiConfigured ? "Configured courier" : "Manual fulfillment",
          estimateLabel: method
            ? `Estimate ${method.estimateDaysMin}–${method.estimateDaysMax} days. Not a live courier GPS track.`
            : "Estimate unavailable.",
          courierConfirmed: Boolean(method?.courierApiConfigured),
          liveGps: false,
          proofOfDelivery: null,
          failedAttempts: 0,
          events: [
            {
              at: nowIso(),
              label: method?.courierApiConfigured
                ? `Courier event: ${input.next}`
                : `Estimate / manual event: ${input.next}`,
              verified: Boolean(method?.courierApiConfigured),
            },
          ],
        });
      } else {
        const shipment = order.shipments[0]!;
        shipment.events.push({
          at: nowIso(),
          label: `Manual event: ${input.next}`,
          verified: false,
        });
      }
    }
    if (input.next === "DELIVERED") {
      order.fulfillmentState = "ACTIVATION_PENDING";
      for (const item of order.items) {
        item.fulfillment = "ACTIVATION_PENDING";
        item.activation = "PENDING";
      }
    }
    order.updatedAt = nowIso();
    notify(data, order.id, "fulfillment", `Order ${order.reference} is now ${order.fulfillmentState}.`);
    store.write(data);
    return customerOrderView(order);
  });
}

export function programNfcItem(input: {
  orderId: string;
  itemId: string;
  serialNumber: string;
  nfcPublicToken: string;
  nfcDestinationUrl: string;
  actorUserId: string;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.id === input.orderId);
    if (!order) throw new Error("Order not found.");
    if (order.paymentState !== "CONFIRMED") throw new Error("NFC programming waits for payment confirmation.");
    if (order.fulfillmentState !== "PRODUCTION" && order.fulfillmentState !== "NFC_PROGRAMMING") {
      throw new Error("NFC programming starts after production is underway.");
    }
    const item = order.items.find((row) => row.id === input.itemId);
    if (!item) throw new Error("Order item not found.");
    if (item.serialNumber) throw new Error("This item already has a programmed serial.");
    const product = productById(data, item.productId);
    if (!product) throw new Error("Product missing.");
    if (product.personalizationRequired && !item.artwork.at(-1)?.customerApprovedAt) {
      throw new Error("Customer artwork approval is required before NFC programming.");
    }
    const serialNumber = input.serialNumber.trim();
    const nfcPublicToken = input.nfcPublicToken.trim();
    const nfcDestinationUrl = input.nfcDestinationUrl.trim();
    if (serialNumber.length < 4) throw new Error("A unique serial number is required.");
    if (!nfcPublicToken) throw new Error("A public NFC token is required.");
    if (data.devices.some((row) => row.serialNumber === serialNumber)) {
      throw new Error("That serial is already assigned.");
    }
    if (data.devices.some((row) => row.nfcPublicToken === nfcPublicToken)) {
      throw new Error("That NFC token is already assigned.");
    }
    const mapping = validateArtworkMapping({
      qrDestination: item.artwork.at(-1)?.qrDestination ?? null,
      nfcDestination: nfcDestinationUrl,
    });
    if (!mapping.nfcSafe) throw new Error(mapping.reasons.join(" ") || "NFC destination is not safe.");
    const tokenFromUrl = new URL(nfcDestinationUrl).pathname.split("/").filter(Boolean)[1];
    if (tokenFromUrl !== nfcPublicToken) {
      throw new Error("NFC destination token must match the public NFC token.");
    }
    item.serialNumber = serialNumber;
    item.nfcPublicToken = nfcPublicToken;
    item.nfcDestinationUrl = nfcDestinationUrl;
    const activationCode = randomToken(12);
    const device: OwnedDevice = {
      id: randomUUID(),
      ownerUserId: order.customerUserId,
      orderId: order.id,
      orderItemId: item.id,
      productId: product.id,
      officialHardware: true,
      serialNumber,
      name: product.name,
      digitalCardId: item.digitalCardId,
      nfcPublicToken,
      nfcDestinationUrl,
      activation: "PENDING",
      activationCodeHash: hashSecret(activationCode),
      activationExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
      activationUsedAt: null,
      purchaseDate: order.paidAt,
      warrantyExpiresAt: new Date(Date.now() + product.warrantyMonths * 30 * 24 * 60 * 60 * 1000).toISOString(),
      capabilities: product.capabilities,
      createdAt: nowIso(),
    };
    data.devices.push(device);
    store.write(data);
    return { deviceId: device.id, activationCode, nfcDestinationUrl: device.nfcDestinationUrl };
  });
}

export function activateDevice(input: {
  userId: string;
  activationCode?: string | null;
  serialNumber?: string | null;
  nfcPublicToken?: string | null;
  digitalCardId?: string | null;
  name?: string | null;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    if (!input.activationCode) {
      throw new Error("A serial number or profile QR alone is not proof of ownership.");
    }
    const device = data.devices.find((row) => row.activationCodeHash && secretsMatch(input.activationCode!, row.activationCodeHash));
    if (!device) throw new Error("Activation credential was not accepted.");
    if (device.activationUsedAt) throw new Error("This activation credential was already used.");
    if (device.activationExpiresAt && new Date(device.activationExpiresAt).getTime() < Date.now()) {
      throw new Error("This activation credential has expired.");
    }
    if (device.ownerUserId && device.ownerUserId !== input.userId) {
      throw new Error("This device belongs to another account.");
    }
    device.ownerUserId = input.userId;
    device.activation = "ACTIVATED";
    device.activationUsedAt = nowIso();
    device.activationCodeHash = null;
    if (input.digitalCardId) device.digitalCardId = input.digitalCardId;
    if (input.name) device.name = input.name.trim().slice(0, 80);
    if (device.orderId) {
      const order = data.orders.find((row) => row.id === device.orderId);
      if (order) {
        const item = order.items.find((row) => row.id === device.orderItemId);
        if (item) item.activation = "ACTIVATED";
        if (order.items.every((row) => row.activation === "ACTIVATED")) {
          order.fulfillmentState = "ACTIVATED";
        }
      }
    }
    store.write(data);
    return {
      id: device.id,
      name: device.name,
      nfcDestinationUrl: device.nfcDestinationUrl,
      activation: device.activation,
    };
  });
}

const SEED_FALLBACK_PRODUCT: HardwareProduct = {
  id: "fallback",
  slug: "fallback",
  sku: "FALLBACK",
  name: "Device",
  category: "smart_accessory",
  summary: "",
  description: "",
  specs: [],
  compatibility: [],
  finishes: [],
  relatedAccessoryIds: [],
  capabilities: {
    nfcCompatible: true,
    qr: false,
    chipEncoding: null,
    electronicTracking: false,
    appleFindMy: false,
    googleFindHub: false,
    celeFindPassive: false,
    celeFindNetwork: false,
    battery: false,
    charging: false,
    soundAlerts: false,
    separationAlerts: false,
    waterResistance: null,
    materials: null,
    dimensions: null,
    warrantyMonths: 0,
    activationRequired: true,
    verifiedNotes: "",
  },
  unitCostMinor: 0,
  retailPriceMinor: 0,
  currency: "GHS",
  warrantyMonths: 0,
  personalizationRequired: false,
  officialHardware: true,
  photoUrls: [],
  videoUrl: null,
  spin360Url: null,
  featured: false,
  discontinued: false,
  preorder: false,
  published: false,
  createdAt: "2026-12-24T00:00:00.000Z",
  updatedAt: "2026-12-24T00:00:00.000Z",
};

export function listMyDevices(userId: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    return data.devices
      .filter((row) => row.ownerUserId === userId)
      .map((device) => {
        const product = productById(data, device.productId);
        return {
          id: device.id,
          name: device.name,
          model: product?.name ?? device.productId,
          photoUrl: product?.photoUrls[0] ?? null,
          digitalCardId: device.digitalCardId,
          activation: device.activation,
          officialHardware: device.officialHardware,
          capabilities: advertisedCapabilities(
            product ?? {
              ...SEED_FALLBACK_PRODUCT,
              capabilities: device.capabilities,
            }
          ),
          purchaseDate: device.purchaseDate,
          warrantyExpiresAt: device.warrantyExpiresAt,
          celeFind: {
            passive: device.capabilities.celeFindPassive,
            liveLocation: false,
            battery: device.capabilities.battery,
            reason: device.capabilities.celeFindPassive
              ? "CeleFind passive lost-and-found is available. Live location is not stored."
              : "This device has no verified finding hardware.",
          },
          nfcDestinationUrl: device.nfcDestinationUrl,
        };
      });
  });
}

export function registerByoDevice(input: {
  userId: string;
  name: string;
  nfcPublicToken: string;
  nfcDestinationUrl: string;
  digitalCardId?: string | null;
}) {
  return withHardwareStore((store) => {
    const mapping = validateArtworkMapping({ qrDestination: null, nfcDestination: input.nfcDestinationUrl });
    if (!mapping.nfcSafe) throw new Error("BYO NFC destination must be a public /n/{token} URL.");
    const data = store.read();
    if (data.devices.some((row) => row.nfcPublicToken === input.nfcPublicToken && row.ownerUserId !== input.userId)) {
      throw new Error("That NFC token is already owned.");
    }
    const device: OwnedDevice = {
      id: randomUUID(),
      ownerUserId: input.userId,
      orderId: null,
      orderItemId: null,
      productId: "byo",
      officialHardware: false,
      serialNumber: `BYO-${randomToken(6)}`,
      name: input.name.trim().slice(0, 80) || "Third-party NFC device",
      digitalCardId: input.digitalCardId ?? null,
      nfcPublicToken: input.nfcPublicToken,
      nfcDestinationUrl: input.nfcDestinationUrl,
      activation: "ACTIVATED",
      activationCodeHash: null,
      activationExpiresAt: null,
      activationUsedAt: nowIso(),
      purchaseDate: null,
      warrantyExpiresAt: null,
      capabilities: {
        ...SEED_FALLBACK_PRODUCT.capabilities,
        nfcCompatible: true,
        celeFindPassive: true,
        verifiedNotes: "Third-party NFC. No CeleYou warranty or tracking claim.",
      },
      createdAt: nowIso(),
    };
    data.devices.push(device);
    store.write(data);
    return { id: device.id, officialHardware: false, warranty: null, tracking: false };
  });
}

export function reassignDevice(input: { userId: string; deviceId: string; digitalCardId: string | null; name?: string }) {
  return withHardwareStore((store) => {
    const data = store.read();
    const device = data.devices.find((row) => row.id === input.deviceId && row.ownerUserId === input.userId);
    if (!device) throw new Error("Device not found.");
    device.digitalCardId = input.digitalCardId;
    if (input.name) device.name = input.name.trim().slice(0, 80);
    store.write(data);
    return { id: device.id, digitalCardId: device.digitalCardId, nfcDestinationUrl: device.nfcDestinationUrl };
  });
}

export function trackOrder(input: {
  reference: string;
  userId?: string | null;
  trackingSecret?: string | null;
  email?: string | null;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.reference === input.reference);
    if (!order) return null;
    const owner = Boolean(input.userId && order.customerUserId === input.userId);
    const secretOk = Boolean(input.trackingSecret && secretsMatch(input.trackingSecret, order.trackingSecretHash));
    const emailOk = Boolean(
      input.email && order.guestEmail && input.email.trim().toLowerCase() === order.guestEmail
    );
    if (!owner && !(secretOk && emailOk) && !secretOk) return null;
    return customerOrderView(order);
  });
}

export function listOrdersForUser(userId: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    return data.orders.filter((row) => row.customerUserId === userId).map(customerOrderView);
  });
}

export function openAfterSales(input: {
  userId?: string | null;
  reference: string;
  kind: AfterSalesCase["kind"];
  reason: string;
  trackingSecret?: string | null;
  email?: string | null;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.reference === input.reference);
    if (!order) throw new Error("Order not found.");
    const owner = Boolean(input.userId && order.customerUserId === input.userId);
    const secretOk = Boolean(input.trackingSecret && secretsMatch(input.trackingSecret, order.trackingSecretHash));
    const emailOk = Boolean(
      input.email && order.guestEmail && input.email.trim().toLowerCase() === order.guestEmail
    );
    if (!owner && !(secretOk && (emailOk || !order.guestEmail))) {
      throw new Error("Not allowed.");
    }
    const delivered =
      order.fulfillmentState === "DELIVERED" ||
      order.fulfillmentState === "ACTIVATION_PENDING" ||
      order.fulfillmentState === "ACTIVATED";
    if (input.kind === "CANCEL") {
      if (
        order.fulfillmentState === "DELIVERED" ||
        order.fulfillmentState === "ACTIVATION_PENDING" ||
        order.fulfillmentState === "ACTIVATED" ||
        order.fulfillmentState === "CANCELLED" ||
        order.fulfillmentState === "REFUNDED"
      ) {
        throw new Error("This order can no longer be cancelled.");
      }
    } else if (!delivered) {
      throw new Error("This order is not eligible for that after-sales request.");
    }
    const row: AfterSalesCase = {
      id: randomUUID(),
      orderId: order.id,
      itemId: null,
      deviceId: null,
      kind: input.kind,
      status: "OPEN",
      reason: input.reason.trim().slice(0, 500),
      createdAt: nowIso(),
    };
    data.afterSales.push(row);
    if (input.kind === "RETURN") {
      assertFulfillmentTransition(order.fulfillmentState, "RETURN_REQUESTED");
      order.fulfillmentState = "RETURN_REQUESTED";
    }
    if (input.kind === "WARRANTY") {
      assertFulfillmentTransition(order.fulfillmentState, "WARRANTY_CLAIM");
      order.fulfillmentState = "WARRANTY_CLAIM";
    }
    store.write(data);
    return row;
  });
}

export function pocketHardwareAnswer(userId: string, instruction: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    const text = instruction.trim().toLowerCase();
    const orders = data.orders.filter((row) => row.customerUserId === userId);
    const devices = data.devices.filter((row) => row.ownerUserId === userId);
    if (/where is my celeyou order|when will my card arrive/.test(text)) {
      const latest = orders.at(-1);
      if (!latest) return "No CeleYou hardware order is on this account.";
      return `Order ${latest.reference} is ${latest.fulfillmentState.replaceAll("_", " ").toLowerCase()}. Delivery dates are estimates unless a courier confirms an event. Live courier GPS is not available.`;
    }
    if (/help me activate/.test(text)) {
      return "Open My Devices, enter the one-time activation code from the delivery pack, and assign a CeleYou profile. A serial or profile QR alone cannot claim a device.";
    }
    if (/show my accessories/.test(text)) {
      if (!devices.length) return "No CeleYou devices are registered on this account.";
      return devices.map((row) => `${row.name} (${row.activation})`).join("; ");
    }
    if (/find my tracking card/.test(text)) {
      const tracking = devices.filter((row) => row.capabilities.celeFindPassive);
      if (!tracking.length) return "No tracking-capable CeleYou device is registered. Live Find My is not available.";
      return `${tracking.length} device(s) support CeleFind passive lost-and-found. Live location is not stored.`;
    }
    return null;
  });
}

export function adminSnapshot() {
  return withHardwareStore((store) => {
    const data = store.read();
    const lowStock = data.inventory.filter((row) => row.onHand - row.reserved <= row.reorderThreshold);
    const valuation = data.products.reduce((sum, product) => {
      const bucket = bucketFor(data, product.id);
      return sum + (bucket?.onHand ?? 0) * product.unitCostMinor;
    }, 0);
    const retail = data.orders
      .filter((row) => row.paymentState === "CONFIRMED")
      .reduce((sum, row) => sum + row.totalMinor, 0);
    return {
      products: data.products,
      inventory: data.inventory,
      orders: data.orders.map((order) => ({
        id: order.id,
        reference: order.reference,
        paymentState: order.paymentState,
        fulfillmentState: order.fulfillmentState,
        totalMinor: order.totalMinor,
        customerUserId: order.customerUserId,
        items: order.items.map((item) => ({
          id: item.id,
          name: item.name,
          sku: item.sku,
          quantity: item.quantity,
          serialNumber: item.serialNumber,
          nfcDestinationUrl: item.nfcDestinationUrl,
          artworkApproved: Boolean(item.artwork.at(-1)?.customerApprovedAt),
          personalizationRequired: Boolean(productById(data, item.productId)?.personalizationRequired),
          nfcPublicToken: item.nfcPublicToken,
          artworkNfcDestination: item.artwork.at(-1)?.nfcDestination ?? null,
          artworkQrDestination: item.artwork.at(-1)?.qrDestination ?? null,
          cardholderName: item.personalization?.cardholderName || item.personalization?.displayName || null,
        })),
        shipments: order.shipments.map((shipment) => ({
          id: shipment.id,
          state: shipment.state,
          trackingNumber: shipment.trackingNumber,
          courierName: shipment.courierName,
          liveGps: false as const,
        })),
      })),
      devices: data.devices.map((device) => ({
        id: device.id,
        serialNumber: device.serialNumber,
        activation: device.activation,
        officialHardware: device.officialHardware,
      })),
      afterSales: data.afterSales,
      suppliers: data.suppliers,
      purchaseOrders: data.purchaseOrders,
      promos: data.promos,
      deliveryMethods: data.deliveryMethods,
      notifications: data.notifications.slice(-50),
      lowStock,
      margin: { inventoryCostMinor: valuation, confirmedSalesMinor: retail },
      settings: data.settings,
      nfcQueue: data.orders.flatMap((order) => {
        if (order.paymentState !== "CONFIRMED") return [];
        if (order.fulfillmentState !== "PRODUCTION" && order.fulfillmentState !== "NFC_PROGRAMMING") return [];
        return order.items
          .filter((item) => !item.serialNumber)
          .map((item) => {
            const product = productById(data, item.productId);
            const artwork = item.artwork.at(-1);
            const artworkReady = !product?.personalizationRequired || Boolean(artwork?.customerApprovedAt);
            let suggestedToken = "";
            if (artwork?.nfcDestination) {
              try {
                suggestedToken = new URL(artwork.nfcDestination).pathname.split("/").filter(Boolean)[1] ?? "";
              } catch {
                suggestedToken = "";
              }
            }
            return {
              orderId: order.id,
              itemId: item.id,
              reference: order.reference,
              sku: item.sku,
              name: item.name,
              quantity: item.quantity,
              fulfillmentState: order.fulfillmentState,
              personalizationRequired: Boolean(product?.personalizationRequired),
              artworkApproved: Boolean(artwork?.customerApprovedAt),
              artworkReady,
              cardholderName: item.personalization?.cardholderName || item.personalization?.displayName || null,
              suggestedToken,
              suggestedUrl: artwork?.nfcDestination ?? (suggestedToken ? `https://www.celeventic.com/n/${suggestedToken}` : ""),
              qrDestination: artwork?.qrDestination ?? null,
            };
          });
      }),
    };
  });
}

export function adminUpsertProduct(input: HardwareProduct, actorUserId: string) {
  return withHardwareStore((store) => {
    assertNoUnsupportedAdvertising(input);
    const data = store.read();
    const index = data.products.findIndex((row) => row.id === input.id);
    const next = { ...input, updatedAt: nowIso(), officialHardware: true as const };
    if (index >= 0) data.products[index] = next;
    else data.products.push({ ...next, createdAt: nowIso() });
    if (!data.inventory.some((row) => row.productId === next.id)) {
      data.inventory.push({
        productId: next.id,
        sku: next.sku,
        onHand: 0,
        reserved: 0,
        incoming: 0,
        damaged: 0,
        returned: 0,
        supplierStock: 0,
        warehouseLocation: "MAIN-VAULT",
        reorderThreshold: 10,
        lotCode: null,
      });
    }
    data.adjustments.push({
      id: randomUUID(),
      productId: next.id,
      kind: "ADJUST",
      quantity: 0,
      reason: `Catalogue upsert by ${actorUserId}`,
      actorUserId,
      createdAt: nowIso(),
    });
    store.write(data);
    return next;
  });
}

export function adminReceiveStock(input: {
  productId: string;
  quantity: number;
  reason: string;
  actorUserId: string;
  lotCode?: string | null;
}) {
  return withHardwareStore((store) => {
    if (input.quantity <= 0) throw new Error("Receive quantity must be positive.");
    if (input.reason.trim().length < 8) throw new Error("An audit reason of at least 8 characters is required.");
    const data = store.read();
    const bucket = bucketFor(data, input.productId);
    if (!bucket) throw new Error("Inventory row missing.");
    bucket.onHand += input.quantity;
    bucket.lotCode = input.lotCode ?? bucket.lotCode;
    data.adjustments.push({
      id: randomUUID(),
      productId: input.productId,
      kind: "RECEIVE",
      quantity: input.quantity,
      reason: input.reason.trim(),
      actorUserId: input.actorUserId,
      createdAt: nowIso(),
    });
    store.write(data);
    return bucket;
  });
}

export function adminCreatePurchaseOrder(input: {
  supplierId: string;
  productId: string;
  quantity: number;
  unitCostMinor: number;
  actorUserId: string;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const po = {
      id: randomUUID(),
      poNumber: `PO-${randomToken(4).toUpperCase()}`,
      supplierId: input.supplierId,
      productId: input.productId,
      quantityOrdered: input.quantity,
      quantityReceived: 0,
      unitCostMinor: input.unitCostMinor,
      status: "ORDERED" as const,
      createdAt: nowIso(),
    };
    data.purchaseOrders.push(po);
    const bucket = bucketFor(data, input.productId);
    if (bucket) bucket.incoming += input.quantity;
    store.write(data);
    return po;
  });
}

export function adminResolveAfterSales(input: {
  caseId: string;
  status: AfterSalesCase["status"];
  actorUserId: string;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const row = data.afterSales.find((item) => item.id === input.caseId);
    if (!row) throw new Error("After-sales case not found.");
    if (input.status === "OPEN") throw new Error("Choose approve, reject, or close.");
    row.status = input.status;
    data.adjustments.push({
      id: randomUUID(),
      productId: "after-sales",
      kind: "ADJUST",
      quantity: 0,
      reason: `After-sales ${row.kind} ${input.status} by ${input.actorUserId}. Refunds stay on the original payment owner.`,
      actorUserId: input.actorUserId,
      createdAt: nowIso(),
    });
    store.write(data);
    return row;
  });
}

export function adminRecordShipment(input: {
  orderId: string;
  trackingNumber: string | null;
  courierName: string | null;
  actorUserId: string;
}) {
  return withHardwareStore((store) => {
    const data = store.read();
    const order = data.orders.find((row) => row.id === input.orderId);
    if (!order) throw new Error("Order not found.");
    if (order.paymentState !== "CONFIRMED") {
      throw new Error("Shipment records wait for payment confirmation.");
    }
    const method = data.deliveryMethods.find((row) => row.id === order.deliveryMethodId);
    if (order.shipments.length === 0) {
      order.shipments.push({
        id: randomUUID(),
        orderId: order.id,
        itemIds: order.items.map((row) => row.id),
        methodId: order.deliveryMethodId ?? "standard",
        state: "PACKED",
        trackingNumber: input.trackingNumber,
        courierName: input.courierName || (method?.courierApiConfigured ? "Configured courier" : "Manual fulfillment"),
        estimateLabel: method
          ? `Estimate ${method.estimateDaysMin}–${method.estimateDaysMax} days. Not a live courier GPS track.`
          : "Estimate unavailable.",
        courierConfirmed: false,
        liveGps: false,
        proofOfDelivery: null,
        failedAttempts: 0,
        events: [
          {
            at: nowIso(),
            label: `Manual shipment record by ${input.actorUserId}. Not live courier GPS.`,
            verified: false,
          },
        ],
      });
    } else {
      const shipment = order.shipments[0]!;
      shipment.trackingNumber = input.trackingNumber ?? shipment.trackingNumber;
      shipment.courierName = input.courierName ?? shipment.courierName;
      shipment.liveGps = false;
      shipment.courierConfirmed = false;
      shipment.events.push({
        at: nowIso(),
        label: `Manual tracking update. Not live courier GPS.`,
        verified: false,
      });
    }
    order.updatedAt = nowIso();
    store.write(data);
    return customerOrderView(order);
  });
}

export function adminReceivePurchaseOrder(input: {
  purchaseOrderId: string;
  quantity: number;
  actorUserId: string;
}) {
  return withHardwareStore((store) => {
    if (input.quantity <= 0) throw new Error("Receive quantity must be positive.");
    const data = store.read();
    const po = data.purchaseOrders.find((row) => row.id === input.purchaseOrderId);
    if (!po) throw new Error("Purchase order not found.");
    const remaining = po.quantityOrdered - po.quantityReceived;
    if (input.quantity > remaining) throw new Error("Receive quantity exceeds the open purchase order.");
    po.quantityReceived += input.quantity;
    po.status = po.quantityReceived >= po.quantityOrdered ? "RECEIVED" : "PARTIAL";
    const bucket = bucketFor(data, po.productId);
    if (!bucket) throw new Error("Inventory row missing.");
    bucket.onHand += input.quantity;
    bucket.incoming = Math.max(0, bucket.incoming - input.quantity);
    data.adjustments.push({
      id: randomUUID(),
      productId: po.productId,
      kind: "RECEIVE",
      quantity: input.quantity,
      reason: `Received against ${po.poNumber}`,
      actorUserId: input.actorUserId,
      createdAt: nowIso(),
    });
    store.write(data);
    return po;
  });
}

export function rememberView(key: string, productId: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    const row = data.recentlyViewed.find((item) => item.key === key);
    if (row) {
      row.productIds = [productId, ...row.productIds.filter((id) => id !== productId)].slice(0, 12);
      row.updatedAt = nowIso();
    } else {
      data.recentlyViewed.push({ key, productIds: [productId], updatedAt: nowIso() });
    }
    store.write(data);
  });
}

export function toggleSaved(key: string, productId: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    const product = productById(data, productId);
    if (!product || !product.published) throw new Error("That product cannot be saved.");
    let row = data.saved.find((item) => item.key === key);
    if (!row) {
      row = { key, productIds: [] };
      data.saved.push(row);
    }
    row.productIds = row.productIds.includes(product.id)
      ? row.productIds.filter((id) => id !== product.id)
      : [...row.productIds, product.id];
    store.write(data);
    return row.productIds;
  });
}

function publicSavedProduct(data: HardwareCommerceStoreData, product: HardwareProduct) {
  const bucket = bucketFor(data, product.id);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    summary: product.summary,
    category: product.category,
    retailPriceMinor: product.retailPriceMinor,
    availability: resolveAvailability(product, bucket),
    featured: product.featured,
    photoUrls: product.photoUrls,
    advertisedCapabilities: advertisedCapabilities(product),
  };
}

export function listSavedAndRecent(key: string) {
  return withHardwareStore((store) => {
    const data = store.read();
    const saved = data.saved.find((row) => row.key === key)?.productIds ?? [];
    return {
      saved,
      recent: data.recentlyViewed.find((row) => row.key === key)?.productIds ?? [],
      products: saved
        .map((id) => productById(data, id))
        .filter((product): product is HardwareProduct => Boolean(product && product.published))
        .map((product) => publicSavedProduct(data, product)),
    };
  });
}

export function mergeSaved(fromKey: string, toKey: string) {
  return withHardwareStore((store) => {
    if (fromKey === toKey) {
      const data = store.read();
      const saved = data.saved.find((row) => row.key === toKey)?.productIds ?? [];
      return {
        saved,
        recent: data.recentlyViewed.find((row) => row.key === toKey)?.productIds ?? [],
        products: saved
          .map((id) => productById(data, id))
          .filter((product): product is HardwareProduct => Boolean(product && product.published))
          .map((product) => publicSavedProduct(data, product)),
      };
    }
    const data = store.read();
    const from = data.saved.find((row) => row.key === fromKey);
    if (from?.productIds.length) {
      let to = data.saved.find((row) => row.key === toKey);
      if (!to) {
        to = { key: toKey, productIds: [] };
        data.saved.push(to);
      }
      for (const id of from.productIds) {
        if (!to.productIds.includes(id)) to.productIds.push(id);
      }
      from.productIds = [];
      store.write(data);
    }
    const saved = data.saved.find((row) => row.key === toKey)?.productIds ?? [];
    return {
      saved,
      recent: data.recentlyViewed.find((row) => row.key === toKey)?.productIds ?? [],
      products: saved
        .map((id) => productById(data, id))
        .filter((product): product is HardwareProduct => Boolean(product && product.published))
        .map((product) => publicSavedProduct(data, product)),
    };
  });
}

export function findOrderById(orderId: string) {
  return withHardwareStore((store) => store.read().orders.find((row) => row.id === orderId) ?? null);
}

export function findOrderByPaymentReference(reference: string) {
  return withHardwareStore((store) => store.read().orders.find((row) => row.paymentReference === reference) ?? null);
}

export type { HardwareStore };
