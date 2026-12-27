/**
 * Catalogue placement from a single DesignTemplate record.
 * Approved templates appear in the matching product catalogue and in the
 * CeleMarket digital marketplace. No second template registry.
 */

import { isCatalogueVisible } from "@/lib/creators/lifecycle";

export const CATALOGUE_IDS = [
  "invitation_catalogue",
  "ticket_catalogue",
  "flyer_catalogue",
  "celemarket_digital",
] as const;

export type CatalogueId = (typeof CATALOGUE_IDS)[number];

const PRODUCT_TYPE_CATALOGUES: Record<string, readonly CatalogueId[]> = {
  INVITATION: ["invitation_catalogue", "celemarket_digital"],
  TICKET: ["ticket_catalogue", "celemarket_digital"],
  FLYER: ["flyer_catalogue", "celemarket_digital"],
  BUSINESS_CARD: ["celemarket_digital"],
  COMPLIMENTARY_CARD: ["celemarket_digital"],
  SOCIAL_POST: ["celemarket_digital"],
  SOCIAL_STORY: ["celemarket_digital"],
  WHATSAPP_SHARE: ["celemarket_digital"],
};

export function cataloguesForProductType(productType: string): CatalogueId[] {
  const mapped = PRODUCT_TYPE_CATALOGUES[productType];
  if (mapped) return [...mapped];
  return ["celemarket_digital"];
}

export function templateAppearsInCatalogue(input: {
  productType: string;
  lifecycleStatus: string;
  isActive: boolean;
  catalogue: CatalogueId;
  approvalStatus?: string | null;
}): boolean {
  if (!isCatalogueVisible(input.lifecycleStatus, input.isActive, input.approvalStatus)) return false;
  return cataloguesForProductType(input.productType).includes(input.catalogue);
}

/** Prisma-friendly visibility filter reused by invitation, ticket, and CeleMarket listings. */
export function designTemplateCatalogueWhere(productType?: string) {
  return {
    isActive: true,
    ...(productType ? { productType } : {}),
    OR: [
      { approvalStatus: "APPROVED" as const },
      { approvalStatus: "PUBLISHED" as const },
      { lifecycleStatus: "PUBLISHED" },
    ],
  };
}
