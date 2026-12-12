/**
 * Commercial campaign rules for the existing ticket offer, package, and order
 * records. Prices, fees, and allowances are inputs. Nothing here invents a rate.
 */

export const CAMPAIGN_VISIBILITIES = ["public", "unlisted", "private", "presale", "invitation"] as const;
export type CampaignVisibility = (typeof CAMPAIGN_VISIBILITIES)[number];

export interface CommercialPolicy {
  visibility: CampaignVisibility | null;
  manualSoldOut: boolean;
  venueCapacity: number | null;
  sessionCapacity: number | null;
  perCustomerLimit: number | null;
  issuanceEntitled: boolean;
  /** Null means the organizer has not set a rule, so existing tickets stay transferable. */
  transfersEnabled: boolean | null;
}

export interface CapacitySnapshot {
  quantity: number;
  classSold: number;
  classPending: number;
  classCapacity: number | null;
  eventIssued: number;
  issuanceAllowance: number | null;
  venueCapacity: number | null;
  sessionIssued: number;
  sessionCapacity: number | null;
  customerHeld: number;
  perCustomerLimit: number | null;
  manualSoldOut: boolean;
  buyerIdentified: boolean;
}

const EMPTY_POLICY: CommercialPolicy = {
  visibility: null,
  manualSoldOut: false,
  venueCapacity: null,
  sessionCapacity: null,
  perCustomerLimit: null,
  issuanceEntitled: false,
  transfersEnabled: null,
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function optionalPositive(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return null;
  return value;
}

export function readCommercialPolicy(raw: string | null | undefined): CommercialPolicy {
  try {
    const commercial = asRecord(asRecord(JSON.parse(raw || "{}")).commercial);
    const visibility = CAMPAIGN_VISIBILITIES.find((item) => item === commercial.visibility) ?? null;
    return {
      visibility,
      manualSoldOut: commercial.manualSoldOut === true,
      venueCapacity: optionalPositive(commercial.venueCapacity),
      sessionCapacity: optionalPositive(commercial.sessionCapacity),
      perCustomerLimit: optionalPositive(commercial.perCustomerLimit),
      issuanceEntitled: commercial.issuanceEntitled === true,
      transfersEnabled:
        commercial.transfersEnabled === true ? true : commercial.transfersEnabled === false ? false : null,
    };
  } catch {
    return { ...EMPTY_POLICY };
  }
}

export function writeCommercialPolicy(
  raw: string | null | undefined,
  patch: Partial<CommercialPolicy>
): string {
  let root: Record<string, unknown> = {};
  try {
    root = asRecord(JSON.parse(raw || "{}"));
  } catch {
    root = {};
  }
  const current = readCommercialPolicy(JSON.stringify(root));
  const next = { ...current, ...patch };
  root.commercial = {
    ...(next.visibility ? { visibility: next.visibility } : {}),
    manualSoldOut: next.manualSoldOut,
    ...(next.venueCapacity ? { venueCapacity: next.venueCapacity } : {}),
    ...(next.sessionCapacity ? { sessionCapacity: next.sessionCapacity } : {}),
    ...(next.perCustomerLimit ? { perCustomerLimit: next.perCustomerLimit } : {}),
    ...(next.issuanceEntitled ? { issuanceEntitled: true } : {}),
    ...(next.transfersEnabled === false ? { transfersEnabled: false } : {}),
    ...(next.transfersEnabled === true ? { transfersEnabled: true } : {}),
  };
  return JSON.stringify(root);
}

/** Absent policy stays transferable. Only an explicit false blocks a transfer. */
export function transfersAllowed(raw: string | null | undefined): boolean {
  return readCommercialPolicy(raw).transfersEnabled !== false;
}

export function assertCommercialCapacity(snapshot: CapacitySnapshot): void {
  const quantity = snapshot.quantity;
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Quantity must be at least 1");
  }
  if (snapshot.manualSoldOut) {
    throw new Error("Sales are marked sold out");
  }
  if (
    snapshot.classCapacity != null &&
    snapshot.classSold + snapshot.classPending + quantity > snapshot.classCapacity
  ) {
    throw new Error("Not enough tickets available");
  }
  if (snapshot.issuanceAllowance != null && snapshot.eventIssued + quantity > snapshot.issuanceAllowance) {
    throw new Error("Issuance allowance exceeded");
  }
  if (snapshot.venueCapacity != null && snapshot.eventIssued + quantity > snapshot.venueCapacity) {
    throw new Error("Venue capacity exceeded");
  }
  if (snapshot.sessionCapacity != null && snapshot.sessionIssued + quantity > snapshot.sessionCapacity) {
    throw new Error("Session capacity exceeded");
  }
  if (snapshot.perCustomerLimit != null) {
    if (!snapshot.buyerIdentified) {
      throw new Error("Customer identity is required for this purchase limit");
    }
    if (snapshot.customerHeld + quantity > snapshot.perCustomerLimit) {
      throw new Error("Purchase limit exceeded");
    }
  }
}

export function credentialEffect(kind: "paid" | "complimentary" | "refunded" | "cancelled" | "revoked" | "expired"): {
  countsAsIssued: boolean;
  admits: boolean;
} {
  if (kind === "paid" || kind === "complimentary") return { countsAsIssued: true, admits: true };
  return { countsAsIssued: false, admits: false };
}

/** Manual sold-out changes the sale flag only. The sold count stays untouched. */
export function manualSoldOutDecision(soldCount: number, soldOut: boolean, classCapacity: number | null): {
  soldCount: number;
  inventoryState: "SOLD_OUT" | "ON_SALE";
  manualSoldOut: boolean;
} {
  const physicallyExhausted = classCapacity != null && soldCount >= classCapacity;
  return {
    soldCount,
    manualSoldOut: soldOut,
    inventoryState: soldOut || physicallyExhausted ? "SOLD_OUT" : "ON_SALE",
  };
}

/**
 * A larger allowance reopens an automatically exhausted class.
 * A manual sold-out flag stays closed. Existing sold counts are not rewritten.
 */
export function capacityUpgrade(input: {
  soldCount: number;
  nextMax: number;
  manualSoldOut: boolean;
  inventoryState: string;
}): { maxQuantity: number; inventoryState: string; reopen: boolean } {
  if (!Number.isInteger(input.nextMax) || input.nextMax < 1) {
    throw new Error("Capacity must be a positive whole number");
  }
  if (input.nextMax < input.soldCount) {
    throw new Error("Capacity cannot drop below tickets already sold");
  }
  if (input.manualSoldOut) {
    return { maxQuantity: input.nextMax, inventoryState: "SOLD_OUT", reopen: false };
  }
  if (input.inventoryState === "SOLD_OUT" && input.soldCount < input.nextMax) {
    return { maxQuantity: input.nextMax, inventoryState: "ON_SALE", reopen: true };
  }
  return { maxQuantity: input.nextMax, inventoryState: input.inventoryState, reopen: false };
}

export function publicSalesAccess(input: {
  eventStatus: string;
  isPublic: boolean;
  visibility: CampaignVisibility | null;
}): "listed" | "unlisted" | "hidden" {
  const published = input.eventStatus === "PUBLISHED" || input.eventStatus === "LIVE";
  if (!published) return "hidden";
  if (input.visibility === "private" || input.visibility === "invitation") return "hidden";
  if (input.visibility === "unlisted") return "unlisted";
  if (input.visibility === "public" || input.visibility === "presale") {
    return input.isPublic ? "listed" : "hidden";
  }
  return input.isPublic ? "listed" : "hidden";
}

/** Stable human serial for one admission credential. It is not the admission secret. */
export function ticketSerial(credentialId: string): string {
  const compact = credentialId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if (compact.length < 8) throw new Error("Credential id is too short for a serial");
  return `CV-${compact.slice(-8, -4)}-${compact.slice(-4)}`;
}

export function salesPagePath(slug: string): string {
  return `/events/${encodeURIComponent(slug)}`;
}

/** Promotional target is the sales page. It is not an admission credential. */
export function promotionTarget(origin: string, slug: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}${salesPagePath(slug)}`;
}

export function publicAvailability(input: {
  remaining: number | null;
  manualSoldOut: boolean;
  inventoryState: string;
}): { availability: "on_sale" | "sold_out"; remaining: number | null } {
  if (input.manualSoldOut || input.inventoryState === "SOLD_OUT" || input.inventoryState === "CLOSED") {
    return { availability: "sold_out", remaining: 0 };
  }
  if (input.remaining != null && input.remaining <= 0) {
    return { availability: "sold_out", remaining: 0 };
  }
  return { availability: "on_sale", remaining: input.remaining };
}
