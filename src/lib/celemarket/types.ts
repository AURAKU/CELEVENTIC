import type {
  CeleMarketBusinessType,
  CeleMarketDiscoveryMode,
  CeleMarketRole,
} from "@/lib/ecosystem/celemarket-identity";

export const CELEMARKET_STORE_VERSION = 1;

export type CeleMarketMode = "shopping" | "workspace";

export type CartLineKind = "retail" | "hardware" | "service" | "rental" | "wholesale" | "digital";

export interface CeleMarketAccount {
  userId: string;
  roles: CeleMarketRole[];
  activeMode: CeleMarketMode;
  activeBusinessId: string | null;
  updatedAt: string;
}

export interface CeleMarketBusiness {
  id: string;
  ownerUserId: string;
  displayName: string;
  businessType: CeleMarketBusinessType;
  merchantId: string | null;
  vendorId: string | null;
  verificationStatus: "NOT_VERIFIED" | "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";
  staff: Array<{ userId: string; role: "OWNER" | "MANAGER" | "STAFF" | "VIEWER" }>;
  createdAt: string;
  updatedAt: string;
}

export interface CeleMarketCartLine {
  id: string;
  kind: CartLineKind;
  merchantKey: string;
  merchantName: string;
  title: string;
  quantity: number;
  unitPriceMinor: number;
  currency: string;
  productId?: string;
  variantId?: string;
  hardwareSlug?: string;
  vendorSlug?: string;
  href: string;
  checkoutOwner: "commerce_unpaid_order" | "celeyou_hardware" | "marketplace_booking";
}

export interface CeleMarketCart {
  userId: string;
  lines: CeleMarketCartLine[];
  updatedAt: string;
}

export interface WholesaleRfq {
  id: string;
  buyerUserId: string;
  merchantId: string | null;
  productId: string | null;
  title: string;
  quantity: number;
  moq: number;
  targetPriceMinor: number | null;
  currency: string;
  status: "OPEN" | "QUOTED" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  quotedPriceMinor: number | null;
  notes: string;
  createdAt: string;
}

export interface GroupBuyCampaign {
  id: string;
  merchantId: string | null;
  title: string;
  productId: string | null;
  unitPriceMinor: number;
  verifiedPrice: boolean;
  currency: string;
  thresholdQty: number;
  deadlineAt: string;
  committedQty: number;
  status: "OPEN" | "THRESHOLD_MET" | "EXPIRED" | "CANCELLED" | "READY_FOR_PAYMENT";
  paymentTaken: boolean;
  createdAt: string;
}

export interface GroupBuyPledge {
  id: string;
  campaignId: string;
  userId: string;
  quantity: number;
  createdAt: string;
}

export interface CeleMarketReport {
  id: string;
  reporterUserId: string;
  targetKind: "listing" | "merchant" | "vendor" | "review" | "message";
  targetId: string;
  reason: string;
  status: "OPEN" | "INVESTIGATING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
}

export interface CeleMarketAuditEvent {
  id: string;
  actorUserId: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface CeleMarketStoreData {
  version: number;
  accounts: CeleMarketAccount[];
  businesses: CeleMarketBusiness[];
  carts: CeleMarketCart[];
  rfqs: WholesaleRfq[];
  campaigns: GroupBuyCampaign[];
  pledges: GroupBuyPledge[];
  reports: CeleMarketReport[];
  audit: CeleMarketAuditEvent[];
}

export interface DiscoveryQuery {
  mode?: CeleMarketDiscoveryMode | "ALL";
  q?: string;
  category?: string;
  city?: string;
  page?: number;
}

export interface DiscoveryItem {
  id: string;
  kind: "product" | "hardware" | "vendor" | "venue" | "storefront";
  mode: CeleMarketDiscoveryMode;
  title: string;
  subtitle: string;
  href: string;
  priceMinor: number | null;
  currency: string | null;
  availability: string | null;
  verified: boolean;
  merchantKey: string;
  merchantName: string;
  imageUrl: string | null;
  city: string | null;
}
