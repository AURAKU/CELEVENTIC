import { prisma } from "@/lib/prisma";
import { commerceMerchantService } from "@/services/commerce/merchant.service";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";
import {
  workspaceSectionsFor,
  type CeleMarketBusinessType,
} from "@/lib/ecosystem/celemarket-identity";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import {
  canManageBusiness,
  ensureAccount,
  setAccountRoles,
  switchAccountMode,
  upsertBusiness,
} from "@/lib/celemarket/domain";
import type { CeleMarketRole } from "@/lib/ecosystem/celemarket-identity";

function inferBusinessType(input: {
  merchantCategory?: string | null;
  vendorCategory?: string | null;
}): CeleMarketBusinessType {
  const blob = `${input.merchantCategory ?? ""} ${input.vendorCategory ?? ""}`.toLowerCase();
  if (blob.includes("wholesale")) return "wholesaler";
  if (blob.includes("venue")) return "venue";
  if (blob.includes("rent")) return "rental";
  if (blob.includes("photo") || blob.includes("dj") || blob.includes("cater") || blob.includes("service")) {
    return "service";
  }
  if (blob.includes("creator") || blob.includes("template")) return "creator";
  if (blob.includes("consult") || blob.includes("professional")) return "professional";
  return "retailer";
}

export async function pocketMarketAnswer(userId: string, instruction: string) {
  const text = instruction.trim().toLowerCase();
  const workspace = await readCeleMarketWorkspace(userId);
  if (/celemarket listing|show celemarket|what can i shop/.test(text)) {
    const { searchCeleMarketDiscovery } = await import("@/services/celemarket/discovery.service");
    const discovery = await searchCeleMarketDiscovery({ mode: "ALL", page: 1 });
    if (!discovery.items.length) {
      return "No published CeleMarket listings are available from the current catalogues. Live money is not claimed.";
    }
    return discovery.items
      .slice(0, 6)
      .map((item) => `${item.title} (${item.merchantName})`)
      .join("; ");
  }
  if (/business workspace|my celemarket workspace/.test(text)) {
    if (!workspace.active) {
      return "No Business Workspace profile is linked yet. Commerce does not require an event. Payroll stays closed.";
    }
    return `${workspace.active.displayName} is ${workspace.active.verificationStatus}. Catalogue rows: ${workspace.productCount}. Low-stock rows: ${workspace.lowStock.length}.`;
  }
  return null;
}

export async function readCeleMarketWorkspace(userId: string) {
  const merchant = await commerceMerchantService.getMine(userId).catch(() => null);
  const vendor = await prisma.vendor
    .findFirst({
      where: { userId },
      select: {
        id: true,
        businessName: true,
        category: true,
        isVerified: true,
        verificationStatus: true,
        slug: true,
      },
    })
    .catch(() => null);

  const products = merchant
    ? await commerceRetailCatalogService.listMerchantProducts(userId, 1, 20).catch(() => ({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
      }))
    : { items: [], total: 0, page: 1, pageSize: 20 };

  const bookings = vendor
    ? await prisma.vendorBooking
        .findMany({
          where: { vendorId: vendor.id },
          orderBy: { createdAt: "desc" },
          take: 8,
          select: { id: true, status: true, createdAt: true },
        })
        .catch(() => [])
    : [];

  const lowStock = products.items.flatMap((product) =>
    product.variants
      .filter((variant) => (variant.inventory?.availableQty ?? 0) <= (variant.inventory?.lowStockThreshold ?? 5))
      .map((variant) => ({
        productId: product.id,
        title: product.title,
        sku: variant.skuCode,
        availableQty: variant.inventory?.availableQty ?? 0,
      }))
  );

  return withCeleMarketStore((store) => {
    const data = store.read();
    const account = ensureAccount(data, userId);
    if (merchant || vendor) {
      const business = upsertBusiness(data, {
        ownerUserId: userId,
        displayName: merchant?.displayName || vendor?.businessName || "Business",
        businessType: inferBusinessType({
          merchantCategory: merchant?.businessCategory,
          vendorCategory: vendor?.category,
        }),
        merchantId: merchant?.id ?? null,
        vendorId: vendor?.id ?? merchant?.vendorId ?? null,
        verificationStatus:
          merchant?.verificationStatus === "VERIFIED" || vendor?.isVerified
            ? "VERIFIED"
            : merchant?.verificationStatus === "PENDING"
              ? "PENDING"
              : "NOT_VERIFIED",
      });
      account.activeBusinessId = account.activeBusinessId ?? business.id;
    }
    store.write(data);
    const businesses = data.businesses.filter(
      (row) => row.ownerUserId === userId || row.staff.some((staff) => staff.userId === userId)
    );
    const active = businesses.find((row) => row.id === account.activeBusinessId) ?? businesses[0] ?? null;
    return {
      account,
      businesses,
      active,
      sections: active ? workspaceSectionsFor(active.businessType) : [],
      merchant,
      vendor,
      products: products.items.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
      })),
      productCount: products.total,
      bookings,
      lowStock,
      honesty: {
        payroll: false,
        liveMoney: false,
        invoicesBeyondQuotes: false,
      },
    };
  });
}

export async function updateCeleMarketRoles(userId: string, roles: CeleMarketRole[]) {
  return withCeleMarketStore((store) => {
    const data = store.read();
    const account = setAccountRoles(data, userId, roles);
    store.write(data);
    return account;
  });
}

export async function switchCeleMarketMode(
  userId: string,
  mode: "shopping" | "workspace",
  businessId?: string | null
) {
  return withCeleMarketStore((store) => {
    const data = store.read();
    if (businessId) {
      const business = data.businesses.find((row) => row.id === businessId);
      if (!business || !canManageBusiness(business, userId)) {
        throw new Error("Not authorized for this business");
      }
    }
    const account = switchAccountMode(data, userId, mode, businessId);
    store.write(data);
    return account;
  });
}

export async function onboardCeleMarketBusiness(
  userId: string,
  input: {
    displayName: string;
    businessType: CeleMarketBusinessType;
    merchantKind?: "INDIVIDUAL" | "BUSINESS";
  }
) {
  const merchant = await commerceMerchantService.register(userId, {
    displayName: input.displayName,
    merchantKind: input.merchantKind ?? "BUSINESS",
    businessCategory: input.businessType,
    linkExistingVendor: true,
  });
  return withCeleMarketStore((store) => {
    const data = store.read();
    const business = upsertBusiness(data, {
      ownerUserId: userId,
      displayName: input.displayName,
      businessType: input.businessType,
      merchantId: merchant.id,
      vendorId: merchant.vendorId,
      verificationStatus: "NOT_VERIFIED",
    });
    switchAccountMode(data, userId, "workspace", business.id);
    store.write(data);
    return {
      business,
      merchantId: merchant.id,
      verificationStatus: business.verificationStatus,
      sections: workspaceSectionsFor(input.businessType),
      honesty: "Verification stays pending until an authorized review. This form does not bypass regulatory checks.",
    };
  });
}
