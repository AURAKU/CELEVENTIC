import { prisma } from "@/lib/prisma";
import type { SellerAccountRole, SellerRoleStatus } from "@/lib/sellers/categories";
import { SELLER_ACCOUNT_ROLES } from "@/lib/sellers/categories";

export interface SellerRoleView {
  category: SellerAccountRole;
  status: SellerRoleStatus;
  fraudFlag: boolean;
  sourceType: string;
  sourceId: string | null;
  workspaceHref: string;
}

const WORKSPACES: Record<SellerAccountRole, string> = {
  CREATOR: "/dashboard/design-studio/creators",
  VENDOR: "/dashboard/vendor-portal",
  MERCHANT: "/dashboard/commerce/store",
  WHOLESALER: "/dashboard/commerce/store",
  SERVICE_PROVIDER: "/dashboard/vendor-portal",
  EVENT_ORGANIZER: "/dashboard/events",
};

function asStatus(value: string | null | undefined): SellerRoleStatus {
  if (value === "SUSPENDED" || value === "PENDING" || value === "INELIGIBLE" || value === "ACTIVE") {
    return value;
  }
  return "ACTIVE";
}

export class SellerRolesService {
  async listForUser(userId: string): Promise<SellerRoleView[]> {
    const [user, profile, vendors, merchants, stored] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } }),
      prisma.designerProfile.findUnique({ where: { userId }, select: { id: true, termsAcceptedAt: true } }),
      prisma.vendor.findMany({ where: { userId }, select: { id: true, status: true, isActive: true } }),
      prisma.commerceMerchant.findMany({
        where: { userId },
        select: { id: true, status: true, merchantKind: true },
      }),
      prisma.sellerBusinessRole.findMany({ where: { userId } }).catch(() => []),
    ]);

    const derived: SellerRoleView[] = [];
    if (profile?.termsAcceptedAt) {
      derived.push({
        category: "CREATOR",
        status: "ACTIVE",
        fraudFlag: false,
        sourceType: "designer_profile",
        sourceId: profile.id,
        workspaceHref: WORKSPACES.CREATOR,
      });
    }
    const vendor = vendors[0];
    if (vendor) {
      derived.push({
        category: "VENDOR",
        status: vendor.isActive ? "ACTIVE" : "SUSPENDED",
        fraudFlag: false,
        sourceType: "vendor",
        sourceId: vendor.id,
        workspaceHref: WORKSPACES.VENDOR,
      });
      derived.push({
        category: "SERVICE_PROVIDER",
        status: vendor.isActive ? "ACTIVE" : "SUSPENDED",
        fraudFlag: false,
        sourceType: "vendor",
        sourceId: vendor.id,
        workspaceHref: WORKSPACES.SERVICE_PROVIDER,
      });
    }
    const merchant = merchants[0];
    if (merchant) {
      derived.push({
        category: "MERCHANT",
        status: merchant.status === "SUSPENDED" ? "SUSPENDED" : merchant.status === "ACTIVE" ? "ACTIVE" : "PENDING",
        fraudFlag: false,
        sourceType: "commerce_merchant",
        sourceId: merchant.id,
        workspaceHref: WORKSPACES.MERCHANT,
      });
    }
    if (user && (user.role === "ORGANIZER" || user.role === "ADMIN" || user.role === "SUPER_ADMIN" || user.role === "AGENCY")) {
      derived.push({
        category: "EVENT_ORGANIZER",
        status: "ACTIVE",
        fraudFlag: false,
        sourceType: "user",
        sourceId: user.id,
        workspaceHref: WORKSPACES.EVENT_ORGANIZER,
      });
    }

    const storedByCategory = new Map(stored.map((row) => [row.category, row]));
    for (const role of derived) {
      const flagged = storedByCategory.get(role.category);
      if (flagged) {
        role.fraudFlag = flagged.fraudFlag;
        role.status = flagged.status === "SUSPENDED" ? "SUSPENDED" : role.status;
      }
    }

    await this.persistDerived(userId, derived);
    return derived.sort(
      (a, b) => SELLER_ACCOUNT_ROLES.indexOf(a.category) - SELLER_ACCOUNT_ROLES.indexOf(b.category)
    );
  }

  async setFraudFlag(userId: string, category: SellerAccountRole, fraudFlag: boolean, adminUserId: string) {
    const roles = await this.listForUser(userId);
    const match = roles.find((row) => row.category === category);
    await prisma.sellerBusinessRole.upsert({
      where: { userId_category: { userId, category } },
      create: {
        userId,
        category,
        status: match?.status ?? "ACTIVE",
        fraudFlag,
        sourceType: match?.sourceType ?? "user",
        sourceId: match?.sourceId,
      },
      update: { fraudFlag },
    });
    return { userId, category, fraudFlag, updatedBy: adminUserId };
  }

  private async persistDerived(userId: string, roles: SellerRoleView[]) {
    for (const role of roles) {
      try {
        await prisma.sellerBusinessRole.upsert({
          where: { userId_category: { userId, category: role.category } },
          create: {
            userId,
            category: role.category,
            status: role.status,
            fraudFlag: role.fraudFlag,
            sourceType: role.sourceType,
            sourceId: role.sourceId,
          },
          update: {
            sourceType: role.sourceType,
            sourceId: role.sourceId,
          },
        });
      } catch {
        // Table may be absent until the additive migration is applied on this database.
      }
    }
  }
}

export const sellerRolesService = new SellerRolesService();
