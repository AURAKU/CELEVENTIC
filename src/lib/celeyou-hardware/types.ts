/**
 * CeleYou hardware commerce types.
 * File-backed store. Production SQLite is not migrated by this module.
 */

export const CELEYOU_HARDWARE_PAYMENT_KIND = "celeyou-hardware" as const;
export const CELEYOU_HARDWARE_CURRENCY = "GHS" as const;
export const CELEYOU_HARDWARE_STORE_VERSION = 1;

export const HARDWARE_CATEGORIES = [
  "basic_nfc_card",
  "tracking_nfc_card",
  "nfc_ring",
  "nfc_wristband",
  "nfc_keychain",
  "nfc_sticker",
  "tracking_accessory",
  "nfc_counter_stand",
  "smart_accessory",
  "corporate_custom",
  "future_hardware",
] as const;

export type HardwareCategory = (typeof HARDWARE_CATEGORIES)[number];

export const AVAILABILITY_STATES = [
  "available",
  "preorder",
  "out_of_stock",
  "discontinued",
] as const;

export type AvailabilityState = (typeof AVAILABILITY_STATES)[number];

export const FULFILLMENT_STATES = [
  "ORDER_RECEIVED",
  "PAYMENT_PENDING",
  "PAYMENT_CONFIRMED",
  "PERSONALIZATION_PENDING",
  "ARTWORK_APPROVED",
  "PRODUCTION",
  "NFC_PROGRAMMING",
  "DEVICE_ASSIGNMENT",
  "QC",
  "READY_FOR_DISPATCH",
  "DISPATCHED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "ACTIVATION_PENDING",
  "ACTIVATED",
  "CANCELLED",
  "PAYMENT_FAILED",
  "PRODUCTION_EXCEPTION",
  "DELIVERY_FAILED",
  "RETURN_REQUESTED",
  "RETURNED",
  "EXCHANGE",
  "REFUNDED",
  "WARRANTY_CLAIM",
] as const;

export type FulfillmentState = (typeof FULFILLMENT_STATES)[number];

export const PAYMENT_STATES = [
  "UNPAID",
  "PENDING",
  "CONFIRMED",
  "FAILED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
] as const;

export type HardwarePaymentState = (typeof PAYMENT_STATES)[number];

export const SHIPMENT_STATES = [
  "NOT_SHIPPED",
  "PACKED",
  "DISPATCHED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED_ATTEMPT",
  "RESCHEDULED",
  "RETURN_TO_SENDER",
] as const;

export type ShipmentState = (typeof SHIPMENT_STATES)[number];

export const ACTIVATION_STATES = [
  "NOT_READY",
  "PENDING",
  "ACTIVATED",
  "REVOKED",
  "TRANSFERRED",
  "LOST",
  "DEACTIVATED",
] as const;

export type DeviceActivationState = (typeof ACTIVATION_STATES)[number];

export type CapabilityManifest = {
  nfcCompatible: boolean;
  qr: boolean;
  chipEncoding: string | null;
  electronicTracking: boolean;
  appleFindMy: boolean;
  googleFindHub: boolean;
  celeFindPassive: boolean;
  celeFindNetwork: boolean;
  battery: boolean;
  charging: boolean;
  soundAlerts: boolean;
  separationAlerts: boolean;
  waterResistance: string | null;
  materials: string | null;
  dimensions: string | null;
  warrantyMonths: number;
  activationRequired: boolean;
  verifiedNotes: string;
};

export type HardwareFinish = {
  id: string;
  name: string;
  color: string;
  material: string;
};

export type HardwareProduct = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  category: HardwareCategory;
  summary: string;
  description: string;
  specs: string[];
  compatibility: string[];
  finishes: HardwareFinish[];
  relatedAccessoryIds: string[];
  capabilities: CapabilityManifest;
  unitCostMinor: number;
  retailPriceMinor: number;
  currency: typeof CELEYOU_HARDWARE_CURRENCY;
  warrantyMonths: number;
  personalizationRequired: boolean;
  officialHardware: true;
  photoUrls: string[];
  videoUrl: string | null;
  spin360Url: string | null;
  featured: boolean;
  discontinued: boolean;
  preorder: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type InventoryBucket = {
  productId: string;
  sku: string;
  onHand: number;
  reserved: number;
  incoming: number;
  damaged: number;
  returned: number;
  supplierStock: number;
  warehouseLocation: string;
  reorderThreshold: number;
  lotCode: string | null;
};

export type InventoryAdjustment = {
  id: string;
  productId: string;
  kind:
    | "RECEIVE"
    | "RESERVE"
    | "RELEASE"
    | "CONSUME"
    | "DAMAGE"
    | "RETURN"
    | "ADJUST";
  quantity: number;
  reason: string;
  actorUserId: string | null;
  createdAt: string;
};

export type SupplierRecord = {
  id: string;
  code: string;
  name: string;
  leadTimeDays: number;
  active: boolean;
};

export type PurchaseOrderRecord = {
  id: string;
  poNumber: string;
  supplierId: string;
  productId: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitCostMinor: number;
  status: "DRAFT" | "ORDERED" | "PARTIAL" | "RECEIVED" | "CANCELLED";
  createdAt: string;
};

export type PromoCode = {
  code: string;
  kind: "PERCENT" | "FIXED";
  value: number;
  minSubtotalMinor: number;
  active: boolean;
  expiresAt: string | null;
};

export type DeliveryMethod = {
  id: string;
  name: string;
  kind: "standard" | "express" | "pickup" | "regional" | "international";
  priceMinor: number;
  estimateDaysMin: number;
  estimateDaysMax: number;
  freeOverMinor: number | null;
  active: boolean;
  courierApiConfigured: boolean;
};

export type CartPersonalization = {
  profileMode: "existing" | "create_after" | "assign_after" | "gift";
  digitalCardId: string | null;
  displayName: string;
  title: string;
  company: string;
  photoUrl: string | null;
  logoUrl: string | null;
  finishId: string | null;
  cardholderName: string;
  giftRecipientEmail: string | null;
  corporateRows: Array<{ displayName: string; title: string; email: string }>;
};

export type CartItem = {
  id: string;
  productId: string;
  quantity: number;
  finishId: string | null;
  personalization: CartPersonalization | null;
  unitPriceMinor: number;
};

export type HardwareCart = {
  id: string;
  ownerUserId: string | null;
  guestTokenHash: string | null;
  items: CartItem[];
  promoCode: string | null;
  deliveryMethodId: string | null;
  updatedAt: string;
  abandonedNotifiedAt: string | null;
};

export type ArtworkVersion = {
  version: number;
  frontPreview: string;
  backPreview: string;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  safeMarginMm: number;
  qrDestination: string | null;
  nfcDestination: string | null;
  qrReadable: boolean;
  customerApprovedAt: string | null;
  approvedByUserId: string | null;
};

export type HardwareOrderItem = {
  id: string;
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  finishId: string | null;
  unitPriceMinor: number;
  personalization: CartPersonalization | null;
  artwork: ArtworkVersion[];
  fulfillment: FulfillmentState;
  activation: DeviceActivationState;
  serialNumber: string | null;
  nfcPublicToken: string | null;
  nfcDestinationUrl: string | null;
  digitalCardId: string | null;
  shipmentId: string | null;
};

export type DeliveryAddress = {
  recipientName: string;
  recipientPhone: string;
  recipientEmail: string;
  ghanaPostGps: string | null;
  region: string;
  city: string;
  town: string | null;
  landmark: string | null;
  mapPin: { lat: number; lng: number } | null;
  instructions: string | null;
};

export type ShipmentRecord = {
  id: string;
  orderId: string;
  itemIds: string[];
  methodId: string;
  state: ShipmentState;
  trackingNumber: string | null;
  courierName: string | null;
  estimateLabel: string;
  courierConfirmed: boolean;
  liveGps: false;
  proofOfDelivery: string | null;
  failedAttempts: number;
  events: Array<{ at: string; label: string; verified: boolean }>;
};

export type HardwareOrder = {
  id: string;
  reference: string;
  trackingSecretHash: string;
  customerUserId: string | null;
  guestEmail: string | null;
  guestPhone: string | null;
  kind: "guest" | "registered" | "gift" | "corporate";
  items: HardwareOrderItem[];
  paymentState: HardwarePaymentState;
  fulfillmentState: FulfillmentState;
  paymentId: string | null;
  paymentReference: string | null;
  paymentChannel: "paystack" | "celewallet_sandbox" | "unpaid" | null;
  subtotalMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: typeof CELEYOU_HARDWARE_CURRENCY;
  promoCode: string | null;
  deliveryMethodId: string | null;
  address: DeliveryAddress | null;
  shipments: ShipmentRecord[];
  reservationIds: string[];
  productionQueued: boolean;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
};

export type OwnedDevice = {
  id: string;
  ownerUserId: string | null;
  orderId: string | null;
  orderItemId: string | null;
  productId: string;
  officialHardware: boolean;
  serialNumber: string;
  name: string;
  digitalCardId: string | null;
  nfcPublicToken: string;
  nfcDestinationUrl: string;
  activation: DeviceActivationState;
  activationCodeHash: string | null;
  activationExpiresAt: string | null;
  activationUsedAt: string | null;
  purchaseDate: string | null;
  warrantyExpiresAt: string | null;
  capabilities: CapabilityManifest;
  createdAt: string;
};

export type AfterSalesCase = {
  id: string;
  orderId: string;
  itemId: string | null;
  deviceId: string | null;
  kind: "CANCEL" | "RETURN" | "EXCHANGE" | "WARRANTY" | "DEFECT" | "REFUND";
  status: "OPEN" | "APPROVED" | "REJECTED" | "CLOSED";
  reason: string;
  createdAt: string;
};

export type HardwareNotification = {
  id: string;
  orderId: string;
  channel: "in_app" | "email" | "sms" | "push" | "celeme";
  kind: string;
  body: string;
  delivered: boolean;
  reasonIfSkipped: string | null;
  createdAt: string;
};

export type CommerceSettings = {
  taxPercent: number;
  reservationMinutes: number;
  artworkRequiredBeforeProduction: true;
  currency: typeof CELEYOU_HARDWARE_CURRENCY;
};

export type HardwareCommerceStoreData = {
  version: number;
  products: HardwareProduct[];
  inventory: InventoryBucket[];
  adjustments: InventoryAdjustment[];
  suppliers: SupplierRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  promos: PromoCode[];
  deliveryMethods: DeliveryMethod[];
  carts: HardwareCart[];
  orders: HardwareOrder[];
  devices: OwnedDevice[];
  afterSales: AfterSalesCase[];
  notifications: HardwareNotification[];
  recentlyViewed: Array<{ key: string; productIds: string[]; updatedAt: string }>;
  saved: Array<{ key: string; productIds: string[] }>;
  settings: CommerceSettings;
};
