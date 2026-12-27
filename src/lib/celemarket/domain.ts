import { randomUUID } from "node:crypto";
import {
  CELEMARKET_ROLES,
  type CeleMarketBusinessType,
  type CeleMarketRole,
} from "@/lib/ecosystem/celemarket-identity";
import type {
  CeleMarketAccount,
  CeleMarketBusiness,
  CeleMarketCart,
  CeleMarketCartLine,
  CeleMarketReport,
  CeleMarketStoreData,
  GroupBuyCampaign,
  WholesaleRfq,
} from "./types";

function nowIso() {
  return new Date().toISOString();
}

export function ensureAccount(data: CeleMarketStoreData, userId: string): CeleMarketAccount {
  let account = data.accounts.find((row) => row.userId === userId);
  if (!account) {
    account = {
      userId,
      roles: ["customer"],
      activeMode: "shopping",
      activeBusinessId: null,
      updatedAt: nowIso(),
    };
    data.accounts.push(account);
  }
  if (!account.roles.includes("customer")) account.roles.unshift("customer");
  return account;
}

export function setAccountRoles(
  data: CeleMarketStoreData,
  userId: string,
  roles: CeleMarketRole[]
): CeleMarketAccount {
  const account = ensureAccount(data, userId);
  const next = new Set<CeleMarketRole>(["customer"]);
  for (const role of roles) {
    if ((CELEMARKET_ROLES as readonly string[]).includes(role)) next.add(role);
  }
  account.roles = [...next];
  account.updatedAt = nowIso();
  return account;
}

export function switchAccountMode(
  data: CeleMarketStoreData,
  userId: string,
  mode: "shopping" | "workspace",
  businessId?: string | null
): CeleMarketAccount {
  const account = ensureAccount(data, userId);
  account.activeMode = mode;
  if (businessId !== undefined) account.activeBusinessId = businessId;
  account.updatedAt = nowIso();
  return account;
}

export function upsertBusiness(
  data: CeleMarketStoreData,
  input: {
    ownerUserId: string;
    displayName: string;
    businessType: CeleMarketBusinessType;
    merchantId?: string | null;
    vendorId?: string | null;
    verificationStatus?: CeleMarketBusiness["verificationStatus"];
  }
): CeleMarketBusiness {
  const existing = data.businesses.find(
    (row) =>
      row.ownerUserId === input.ownerUserId &&
      ((input.merchantId && row.merchantId === input.merchantId) ||
        (input.vendorId && row.vendorId === input.vendorId) ||
        row.displayName === input.displayName)
  );
  const stamp = nowIso();
  if (existing) {
    existing.displayName = input.displayName;
    existing.businessType = input.businessType;
    existing.merchantId = input.merchantId ?? existing.merchantId;
    existing.vendorId = input.vendorId ?? existing.vendorId;
    if (input.verificationStatus) existing.verificationStatus = input.verificationStatus;
    existing.updatedAt = stamp;
    return existing;
  }
  const created: CeleMarketBusiness = {
    id: randomUUID(),
    ownerUserId: input.ownerUserId,
    displayName: input.displayName,
    businessType: input.businessType,
    merchantId: input.merchantId ?? null,
    vendorId: input.vendorId ?? null,
    verificationStatus: input.verificationStatus ?? "NOT_VERIFIED",
    staff: [{ userId: input.ownerUserId, role: "OWNER" }],
    createdAt: stamp,
    updatedAt: stamp,
  };
  data.businesses.push(created);
  const account = ensureAccount(data, input.ownerUserId);
  if (!account.roles.includes("merchant")) account.roles.push("merchant");
  account.activeBusinessId = created.id;
  return created;
}

export function canManageBusiness(business: CeleMarketBusiness, userId: string): boolean {
  if (business.ownerUserId === userId) return true;
  const staff = business.staff.find((row) => row.userId === userId);
  return staff?.role === "OWNER" || staff?.role === "MANAGER" || staff?.role === "STAFF";
}

export function getCart(data: CeleMarketStoreData, userId: string): CeleMarketCart {
  let cart = data.carts.find((row) => row.userId === userId);
  if (!cart) {
    cart = { userId, lines: [], updatedAt: nowIso() };
    data.carts.push(cart);
  }
  return cart;
}

export function addCartLine(
  data: CeleMarketStoreData,
  userId: string,
  line: Omit<CeleMarketCartLine, "id">
): CeleMarketCart {
  const cart = getCart(data, userId);
  const existing = cart.lines.find(
    (row) =>
      row.kind === line.kind &&
      row.merchantKey === line.merchantKey &&
      row.productId === line.productId &&
      row.variantId === line.variantId &&
      row.hardwareSlug === line.hardwareSlug &&
      row.vendorSlug === line.vendorSlug
  );
  if (existing) {
    existing.quantity += Math.max(1, line.quantity);
  } else {
    cart.lines.push({ ...line, id: randomUUID(), quantity: Math.max(1, line.quantity) });
  }
  cart.updatedAt = nowIso();
  return cart;
}

export function allocateCartByMerchant(cart: CeleMarketCart) {
  const groups = new Map<
    string,
    { merchantKey: string; merchantName: string; checkoutOwner: CeleMarketCartLine["checkoutOwner"]; lines: CeleMarketCartLine[]; subtotalMinor: number }
  >();
  for (const line of cart.lines) {
    const current = groups.get(line.merchantKey) ?? {
      merchantKey: line.merchantKey,
      merchantName: line.merchantName,
      checkoutOwner: line.checkoutOwner,
      lines: [],
      subtotalMinor: 0,
    };
    current.lines.push(line);
    current.subtotalMinor += line.unitPriceMinor * line.quantity;
    groups.set(line.merchantKey, current);
  }
  return [...groups.values()];
}

export function createRfq(
  data: CeleMarketStoreData,
  input: Omit<WholesaleRfq, "id" | "status" | "quotedPriceMinor" | "createdAt">
): WholesaleRfq {
  if (input.quantity < input.moq) {
    throw new Error(`Quantity must meet the minimum order of ${input.moq}`);
  }
  const rfq: WholesaleRfq = {
    ...input,
    id: randomUUID(),
    status: "OPEN",
    quotedPriceMinor: null,
    createdAt: nowIso(),
  };
  data.rfqs.push(rfq);
  return rfq;
}

export function evaluateGroupBuy(campaign: GroupBuyCampaign, now = new Date()): GroupBuyCampaign {
  const deadline = new Date(campaign.deadlineAt);
  const met = campaign.committedQty >= campaign.thresholdQty;
  if (campaign.status === "CANCELLED") return campaign;
  if (now.getTime() < deadline.getTime()) {
    return { ...campaign, status: met ? "THRESHOLD_MET" : "OPEN", paymentTaken: false };
  }
  if (!met || !campaign.verifiedPrice) {
    return { ...campaign, status: "EXPIRED", paymentTaken: false };
  }
  return { ...campaign, status: "READY_FOR_PAYMENT", paymentTaken: false };
}

export function canChargeGroupBuy(campaign: GroupBuyCampaign, now = new Date()): boolean {
  const evaluated = evaluateGroupBuy(campaign, now);
  return (
    evaluated.status === "READY_FOR_PAYMENT" &&
    evaluated.verifiedPrice &&
    evaluated.committedQty >= evaluated.thresholdQty &&
    new Date(evaluated.deadlineAt).getTime() <= now.getTime() &&
    evaluated.paymentTaken === false
  );
}

export function createGroupBuy(
  data: CeleMarketStoreData,
  input: {
    merchantId?: string | null;
    title: string;
    productId?: string | null;
    unitPriceMinor: number;
    thresholdQty: number;
    deadlineAt: string;
    currency?: string;
  }
): GroupBuyCampaign {
  const title = input.title.trim();
  if (title.length < 2) throw new Error("Enter a group-buy title.");
  const thresholdQty = Math.round(input.thresholdQty);
  if (thresholdQty < 2) throw new Error("A group buy needs a threshold of at least 2.");
  const unitPriceMinor = Math.round(input.unitPriceMinor);
  if (unitPriceMinor < 0) throw new Error("Enter a unit price.");
  const deadline = new Date(input.deadlineAt);
  if (Number.isNaN(deadline.getTime()) || deadline.getTime() <= Date.now()) {
    throw new Error("Choose a future deadline.");
  }
  const campaign: GroupBuyCampaign = {
    id: randomUUID(),
    merchantId: input.merchantId ?? null,
    title,
    productId: input.productId ?? null,
    unitPriceMinor,
    verifiedPrice: false,
    currency: input.currency ?? "GHS",
    thresholdQty,
    deadlineAt: deadline.toISOString(),
    committedQty: 0,
    status: "OPEN",
    paymentTaken: false,
    createdAt: nowIso(),
  };
  data.campaigns.push(campaign);
  return campaign;
}

export function pledgeGroupBuy(
  data: CeleMarketStoreData,
  campaignId: string,
  userId: string,
  quantity: number
): GroupBuyCampaign {
  const campaign = data.campaigns.find((row) => row.id === campaignId);
  if (!campaign) throw new Error("Campaign not found");
  const evaluated = evaluateGroupBuy(campaign);
  if (evaluated.status !== "OPEN" && evaluated.status !== "THRESHOLD_MET") {
    throw new Error("This group buy is no longer open");
  }
  const qty = Math.max(1, Math.round(quantity));
  data.pledges.push({
    id: randomUUID(),
    campaignId,
    userId,
    quantity: qty,
    createdAt: nowIso(),
  });
  campaign.committedQty += qty;
  Object.assign(campaign, evaluateGroupBuy(campaign));
  return campaign;
}

export function createReport(
  data: CeleMarketStoreData,
  input: Omit<CeleMarketReport, "id" | "status" | "createdAt">
): CeleMarketReport {
  const report: CeleMarketReport = {
    ...input,
    id: randomUUID(),
    status: "OPEN",
    createdAt: nowIso(),
  };
  data.reports.push(report);
  return report;
}

export function audit(
  data: CeleMarketStoreData,
  actorUserId: string,
  action: string,
  detail: string
) {
  data.audit.unshift({
    id: randomUUID(),
    actorUserId,
    action,
    detail,
    createdAt: nowIso(),
  });
  data.audit = data.audit.slice(0, 500);
}
