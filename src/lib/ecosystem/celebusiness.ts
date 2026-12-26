/**
 * CeleBusiness is the existing vendor operating surface.
 * It does not create a second merchant ledger, invoice engine, or payment rail.
 * The one merchant write is a vendor-owned booking status on the existing model.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

export const CELEBUSINESS_MERCHANT_OPERATION = {
  id: "vendor_booking_start",
  model: "VendorBooking",
  field: "status",
  fromStatuses: ["DEPOSIT_PAID", "CONFIRMED"],
  resultingStatus: "IN_PROGRESS",
  owner: "vendor",
  existingWriter: "marketplaceBookingService.markInProgress",
  movesMoney: false,
  payroll: false,
  merchantCollection: false,
} as const;

export const CELEBUSINESS_PRODUCT_NAME = "Business Workspace";
export const CELEBUSINESS_DASHBOARD_PATH = "/dashboard/celebusiness";
export const CELEBUSINESS_WORKSPACE_PATH = "/dashboard/celemarket";
export const CELEBUSINESS_OPERATIONS_PATH = "/dashboard/vendor-portal";
export const CELEBUSINESS_ONBOARDING_PATH = "/vendor/onboarding";
export const CELEBUSINESS_MARKETPLACE_PATH = "/celemarket";

const COPY = {
  en: {
    intro:
      "CeleBusiness merchant operations are the existing vendor portal: profile, portfolio, bookings, and quotes.",
    gated:
      "Payroll, merchant payment collection, and invoices beyond those vendor quotes stay gated.",
    merchantOperation:
      "A vendor can mark a booking they own as in progress. That writes the existing booking status only.",
    openOperations: "Open vendor operations",
    marketplace: "Browse the marketplace",
    previewOn: "Preview is on. Operations still use the vendor portal.",
    previewOff: "The extra preview is off. Existing vendor operations stay available.",
    recordsHeading: "Your commercial records",
    noVendor:
      "You do not have a vendor profile yet. This page does not create one. Bookings and services appear after vendor onboarding.",
    noBookings: "No bookings are stored for this vendor yet.",
    activeServices: "Active services",
    openOnboarding: "Open vendor onboarding",
    recordsError: "Vendor records could not be read.",
    bookingsHeading: "Latest bookings",
  },
  fr: {
    intro:
      "Les opérations marchandes CeleBusiness sont le portail prestataire existant : profil, portfolio, réservations et devis.",
    gated:
      "La paie, l'encaissement marchand et les factures au-delà de ces devis restent fermés.",
    merchantOperation:
      "Un prestataire peut marquer sa propre réservation comme en cours. Seul le statut de réservation existant est écrit.",
    openOperations: "Ouvrir les opérations prestataire",
    marketplace: "Parcourir la marketplace",
    previewOn: "L'aperçu est activé. Les opérations utilisent toujours le portail prestataire.",
    previewOff: "L'aperçu supplémentaire est désactivé. Les opérations prestataire existantes restent disponibles.",
    recordsHeading: "Vos enregistrements commerciaux",
    noVendor:
      "Vous n'avez pas encore de profil prestataire. Cette page n'en crée pas. Les réservations et services apparaissent après l'inscription prestataire.",
    noBookings: "Aucune réservation n'est enregistrée pour ce prestataire.",
    activeServices: "Services actifs",
    openOnboarding: "Ouvrir l'inscription prestataire",
    recordsError: "Les enregistrements prestataire n'ont pas pu être lus.",
    bookingsHeading: "Dernières réservations",
  },
  zh: {
    intro: "CeleBusiness 的商户操作就是现有的服务商门户：资料、作品集、预订和报价。",
    gated: "工资、商户收款，以及超出这些报价的发票仍处于关闭状态。",
    merchantOperation: "服务商可以将自己拥有的预订标为进行中。这只写入现有的预订状态。",
    openOperations: "打开服务商操作",
    marketplace: "浏览市集",
    previewOn: "预览已开启。操作仍使用服务商门户。",
    previewOff: "额外预览已关闭。现有服务商操作仍然可用。",
    recordsHeading: "你的商业记录",
    noVendor: "你还没有服务商资料。此页面不会创建资料。完成服务商注册后才会显示预订和服务。",
    noBookings: "该服务商还没有已保存的预订。",
    activeServices: "有效服务",
    openOnboarding: "打开服务商注册",
    recordsError: "无法读取服务商记录。",
    bookingsHeading: "最近的预订",
  },
} as const;

export type CeleBusinessCopyKey = keyof (typeof COPY)["en"];

export function celebusinessCopy(key: CeleBusinessCopyKey, locale: AppLocale | string): string {
  const code = isAppLocale(locale) ? locale : "en";
  return COPY[code][key];
}

export function celebusinessPlaceholdersMatch(): boolean {
  const keys = Object.keys(COPY.en) as CeleBusinessCopyKey[];
  return (["fr", "zh"] as const).every((locale) =>
    keys.every((key) => COPY[locale][key].length > 0)
  );
}
