/**
 * CeleMarket customer identity.
 * Marketplace, shop, vendor portal, and CeleBusiness remain internal namespaces
 * and public aliases. This module does not rename ledgers or rewrite records.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

export const CELEMARKET_PRODUCT_NAME = "CeleMarket";
export const CELEMARKET_WORKSPACE_NAME = "Business Workspace";
export const CELEMARKET_CUSTOMER_PATH = "/celemarket";
export const CELEMARKET_CART_PATH = "/celemarket/cart";
export const CELEMARKET_WHOLESALE_PATH = "/celemarket/wholesale";
export const CELEMARKET_GROUP_BUY_PATH = "/celemarket/group-buy";
export const CELEMARKET_CELEYOU_STORE_PATH = "/celemarket/celeyou";
export const CELEMARKET_WORKSPACE_PATH = "/dashboard/celemarket";
export const CELEMARKET_ONBOARDING_PATH = "/dashboard/celemarket/onboarding";
export const CELEMARKET_ADMIN_PATH = "/admin/celemarket";

export const CELEMARKET_ALIASES = {
  marketplace: "/marketplace",
  shop: "/shop",
  celebusiness: "/dashboard/celebusiness",
  vendorPortal: "/dashboard/vendor-portal",
  merchantStore: "/dashboard/commerce/store",
  merchantCatalog: "/dashboard/commerce/catalog",
  celeyouShop: "/celeyou/shop",
  dashboardMarketplace: "/dashboard/marketplace",
} as const;

export const CELEMARKET_DISCOVERY_MODES = [
  "SHOP",
  "BOOK",
  "RESERVE",
  "HIRE",
  "WHOLESALE",
  "GROUP_BUY",
  "RENT",
] as const;

export type CeleMarketDiscoveryMode = (typeof CELEMARKET_DISCOVERY_MODES)[number];

export const CELEMARKET_ROLES = [
  "customer",
  "retail_seller",
  "wholesaler",
  "business_buyer",
  "merchant",
  "service_provider",
  "freelancer",
  "professional",
  "venue_owner",
  "rental_provider",
  "creator",
  "affiliate",
  "business_employee",
] as const;

export type CeleMarketRole = (typeof CELEMARKET_ROLES)[number];

export const CELEMARKET_BUSINESS_TYPES = [
  "retailer",
  "wholesaler",
  "service",
  "venue",
  "rental",
  "professional",
  "creator",
  "multi",
] as const;

export type CeleMarketBusinessType = (typeof CELEMARKET_BUSINESS_TYPES)[number];

export const CELEMARKET_HONESTY = {
  liveMoney: false,
  escrow: false,
  liveStreaming: false,
  fabricatedStock: false,
  fabricatedCourierGps: false,
  unrestrictedPayouts: false,
  fabricatedSales: false,
  crossBorderLive: false,
  payrollLive: false,
  verifiedIdentityIsQualityGuarantee: false,
} as const;

const COPY = {
  en: {
    product: "CeleMarket",
    tagline: "Shop, book, hire, and run a business in one place.",
    workspace: "Business Workspace",
    switchToWorkspace: "Open Business Workspace",
    switchToShop: "Back to shopping",
    honesty:
      "CeleMarket reuses CelePay and existing catalogues. Live money, escrow, live streaming, courier GPS, and unrestricted payouts are not claimed.",
    shop: "Shop",
    book: "Book",
    reserve: "Reserve",
    hire: "Hire",
    wholesale: "Wholesale",
    groupBuy: "Group buy",
    rent: "Rent",
    search: "Search CeleMarket",
    cart: "Cart",
    saved: "Saved",
    officialStore: "Official CeleYou Store",
    officialStoreBody:
      "First-party CeleYou hardware. Catalogue, inventory, orders, payment, and fulfillment stay on the existing CeleYou store.",
    hardwarePersonalize: "Personalized CeleYou hardware must be finished on the official store before checkout.",
    empty: "Nothing published matches this search yet.",
    loading: "Loading CeleMarket…",
    error: "CeleMarket could not load this catalogue.",
    vendorsPreserved: "Event vendors and venues stay on their existing profiles, bookings, and public links.",
    unpaid: "Retail checkout currently saves an unpaid order. Payment is not taken on this path.",
    groupBuyHold: "Group-buy payment stays closed until the threshold, deadline, and verified price are all met.",
    verifiedNotQuality: "A verified badge means identity checks passed. It is not a quality guarantee.",
    liveVideoOff: "Live and video commerce architecture is present. Live streaming is not operational.",
    crossBorderOff: "Cross-border checkout is not live.",
    payrollOff: "Payroll stays closed until an authorized verified workflow exists.",
    city: "City",
    all: "All",
    compare: "Compare",
    comparison: "Comparison",
    open: "Open",
    eventVendors: "Event vendors and venues",
    retailCatalogue: "Published retail catalogue",
    quotesBookings: "Quotes and bookings",
    setupBusiness: "Set up a business",
    noBusiness: "No business profile is linked yet. Commerce does not require an event.",
    snapshot: "Operational snapshot",
    catalogueRows: "Catalogue rows",
    recentBookings: "Recent bookings",
    lowStock: "Low stock from recorded inventory",
    noLowStock: "No low-stock rows in the current catalogue page.",
    storefront: "Storefront",
    catalogInventory: "Catalogue and inventory",
    vendorOps: "Vendor operations",
    bookings: "Bookings",
    quotes: "Quotations",
    availability: "Availability",
    celepayReporting: "CelePay reporting",
    celemeSupport: "CeleMe support",
    vendorOnboarding: "Vendor onboarding",
    rfqTitle: "Request title",
    rfqQuantity: "Quantity",
    rfqSubmit: "Send wholesale request",
    rfqOpen: "Open requests",
    rfqEmpty: "No wholesale requests yet.",
    groupBuyCreate: "Open a group buy",
    groupBuyTitle: "Campaign title",
    groupBuyThreshold: "Threshold quantity",
    groupBuyPrice: "Unit price (GHS)",
    groupBuyDeadline: "Deadline",
    groupBuyPledge: "Pledge",
    groupBuyEmpty: "No group buys are open yet.",
    groupBuyCreated: "Group buy opened. Payment stays closed until the threshold, deadline, and verified price are met.",
    availInStock: "In stock",
    availOutOfStock: "Out of stock",
    availPreorder: "Preorder",
    availDiscontinued: "Discontinued",
    availListed: "Listed",
    availPublished: "Published",
  },
  fr: {
    product: "CeleMarket",
    tagline: "Achetez, réservez, recrutez et gérez une activité au même endroit.",
    workspace: "Espace entreprise",
    switchToWorkspace: "Ouvrir l'espace entreprise",
    switchToShop: "Retour aux achats",
    honesty:
      "CeleMarket réutilise CelePay et les catalogues existants. L'argent réel, le séquestre, le direct, le GPS livreur et les retraits libres ne sont pas revendiqués.",
    shop: "Boutique",
    book: "Réserver un service",
    reserve: "Réserver",
    hire: "Recruter",
    wholesale: "Gros",
    groupBuy: "Achat groupé",
    rent: "Louer",
    search: "Rechercher dans CeleMarket",
    cart: "Panier",
    saved: "Enregistrés",
    officialStore: "Boutique officielle CeleYou",
    officialStoreBody:
      "Matériel CeleYou de première partie. Catalogue, stock, commandes, paiement et exécution restent sur la boutique CeleYou existante.",
    hardwarePersonalize: "Le matériel CeleYou personnalisé doit être terminé sur la boutique officielle avant le paiement.",
    empty: "Aucun élément publié ne correspond encore à cette recherche.",
    loading: "Chargement de CeleMarket…",
    error: "CeleMarket n'a pas pu charger ce catalogue.",
    vendorsPreserved:
      "Les prestataires et lieux d'événements conservent leurs profils, réservations et liens publics.",
    unpaid: "Le paiement boutique enregistre pour l'instant une commande non payée. Aucun paiement n'est prélevé ici.",
    groupBuyHold:
      "Le paiement d'un achat groupé reste fermé tant que le seuil, l'échéance et le prix vérifié ne sont pas réunis.",
    verifiedNotQuality: "Un badge vérifié signifie que l'identité a été contrôlée. Ce n'est pas une garantie de qualité.",
    liveVideoOff: "L'architecture vidéo et sociale est en place. La diffusion en direct n'est pas opérationnelle.",
    crossBorderOff: "Le paiement transfrontalier n'est pas en service.",
    payrollOff: "La paie reste fermée tant qu'un flux autorisé et vérifié n'existe pas.",
    city: "Ville",
    all: "Tout",
    compare: "Comparer",
    comparison: "Comparaison",
    open: "Ouvrir",
    eventVendors: "Prestataires et lieux d'événements",
    retailCatalogue: "Catalogue boutique publié",
    quotesBookings: "Devis et réservations",
    setupBusiness: "Configurer une activité",
    noBusiness: "Aucun profil d'activité n'est encore lié. Le commerce n'exige pas d'événement.",
    snapshot: "Aperçu opérationnel",
    catalogueRows: "Lignes du catalogue",
    recentBookings: "Réservations récentes",
    lowStock: "Stock bas d'après l'inventaire enregistré",
    noLowStock: "Aucune ligne en stock bas sur cette page du catalogue.",
    storefront: "Vitrine",
    catalogInventory: "Catalogue et stock",
    vendorOps: "Opérations prestataire",
    bookings: "Réservations",
    quotes: "Devis",
    availability: "Disponibilité",
    celepayReporting: "Rapports CelePay",
    celemeSupport: "Assistance CeleMe",
    vendorOnboarding: "Inscription prestataire",
    rfqTitle: "Titre de la demande",
    rfqQuantity: "Quantité",
    rfqSubmit: "Envoyer la demande de gros",
    rfqOpen: "Demandes ouvertes",
    rfqEmpty: "Aucune demande de gros pour le moment.",
    groupBuyCreate: "Ouvrir un achat groupé",
    groupBuyTitle: "Titre de la campagne",
    groupBuyThreshold: "Quantité seuil",
    groupBuyPrice: "Prix unitaire (GHS)",
    groupBuyDeadline: "Échéance",
    groupBuyPledge: "S'engager",
    groupBuyEmpty: "Aucun achat groupé n'est encore ouvert.",
    groupBuyCreated: "Achat groupé ouvert. Le paiement reste fermé tant que le seuil, l'échéance et le prix vérifié ne sont pas réunis.",
    availInStock: "En stock",
    availOutOfStock: "Rupture de stock",
    availPreorder: "Précommande",
    availDiscontinued: "Arrêté",
    availListed: "Publié",
    availPublished: "Publié",
  },
  zh: {
    product: "CeleMarket",
    tagline: "购物、预订、雇佣与经营业务，尽在一处。",
    workspace: "商家工作台",
    switchToWorkspace: "打开商家工作台",
    switchToShop: "返回购物",
    honesty:
      "CeleMarket 复用 CelePay 与现有目录。不宣称真实资金、托管、直播、快递员定位或不受限提现。",
    shop: "购物",
    book: "预约服务",
    reserve: "预订场地",
    hire: "雇佣",
    wholesale: "批发",
    groupBuy: "团购",
    rent: "租赁",
    search: "搜索 CeleMarket",
    cart: "购物车",
    saved: "已保存",
    officialStore: "CeleYou 官方商店",
    officialStoreBody: "第一方 CeleYou 硬件。目录、库存、订单、支付与履约仍由现有 CeleYou 商店负责。",
    hardwarePersonalize: "个性化 CeleYou 硬件须先在官方商店完成设计后再结账。",
    empty: "目前没有符合此搜索的已发布内容。",
    loading: "正在加载 CeleMarket…",
    error: "CeleMarket 无法加载此目录。",
    vendorsPreserved: "活动服务商与场地继续使用原有资料、预订和公开链接。",
    unpaid: "零售结账目前只保存未付款订单。此路径不会收款。",
    groupBuyHold: "团购须同时满足门槛、截止时间和已核实价格后才会开放付款。",
    verifiedNotQuality: "已验证徽章表示身份核验通过，并不保证服务质量。",
    liveVideoOff: "视频与社交电商架构已具备。直播尚未运营。",
    crossBorderOff: "跨境结账尚未开通。",
    payrollOff: "在获得授权且可核验的流程之前，工资发放保持关闭。",
    city: "城市",
    all: "全部",
    compare: "比较",
    comparison: "对比",
    open: "打开",
    eventVendors: "活动服务商与场地",
    retailCatalogue: "已发布零售目录",
    quotesBookings: "报价与预订",
    setupBusiness: "设置业务",
    noBusiness: "尚未关联业务资料。开展商务不需要先创建活动。",
    snapshot: "运营概况",
    catalogueRows: "目录条目",
    recentBookings: "最近预订",
    lowStock: "按已记录库存显示的低库存",
    noLowStock: "当前目录页没有低库存记录。",
    storefront: "店铺",
    catalogInventory: "目录与库存",
    vendorOps: "服务商运营",
    bookings: "预订",
    quotes: "报价",
    availability: "档期",
    celepayReporting: "CelePay 报表",
    celemeSupport: "CeleMe 支持",
    vendorOnboarding: "服务商注册",
    rfqTitle: "需求标题",
    rfqQuantity: "数量",
    rfqSubmit: "提交批发需求",
    rfqOpen: "进行中的需求",
    rfqEmpty: "目前还没有批发需求。",
    groupBuyCreate: "发起团购",
    groupBuyTitle: "活动标题",
    groupBuyThreshold: "成团数量",
    groupBuyPrice: "单价（GHS）",
    groupBuyDeadline: "截止时间",
    groupBuyPledge: "参团",
    groupBuyEmpty: "目前还没有开放的团购。",
    groupBuyCreated: "团购已发起。须同时满足门槛、截止时间和已核实价格后才会开放付款。",
    availInStock: "有货",
    availOutOfStock: "缺货",
    availPreorder: "预订",
    availDiscontinued: "已停售",
    availListed: "已上架",
    availPublished: "已发布",
  },
} as const;

export type CeleMarketCopyKey = keyof (typeof COPY)["en"];

export function celemarketCopy(key: CeleMarketCopyKey, locale: AppLocale | string): string {
  const code = isAppLocale(locale) ? locale : "en";
  return COPY[code][key];
}

export function localizeCeleMarketAvailability(
  value: string | null | undefined,
  locale: AppLocale | string
): string {
  const raw = (value || "listed").trim();
  const key = raw.toLowerCase().replace(/[\s-]+/g, "_");
  const mapped: Record<string, CeleMarketCopyKey> = {
    in_stock: "availInStock",
    available: "availInStock",
    out_of_stock: "availOutOfStock",
    preorder: "availPreorder",
    discontinued: "availDiscontinued",
    listed: "availListed",
    published: "availPublished",
  };
  const copyKey = mapped[key];
  return copyKey ? celemarketCopy(copyKey, locale) : raw;
}

export function celemarketPlaceholdersMatch(): boolean {
  const keys = Object.keys(COPY.en) as CeleMarketCopyKey[];
  return (["fr", "zh"] as const).every((locale) => keys.every((key) => COPY[locale][key].length > 0));
}

export function resolveCeleMarketPath(input: string): string {
  const trimmed = input.trim();
  const hashAt = trimmed.indexOf("#");
  const hash = hashAt >= 0 ? trimmed.slice(hashAt) : "";
  const withoutHash = hashAt >= 0 ? trimmed.slice(0, hashAt) : trimmed;
  const queryAt = withoutHash.indexOf("?");
  const search = queryAt >= 0 ? withoutHash.slice(queryAt) : "";
  let pathname = queryAt >= 0 ? withoutHash.slice(0, queryAt) : withoutHash;
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");

  if (pathname === "/dashboard/marketplace" || pathname === "/market") {
    return `${CELEMARKET_CUSTOMER_PATH}${search}${hash}`;
  }
  if (pathname === CELEMARKET_ALIASES.celebusiness) {
    return `${CELEMARKET_WORKSPACE_PATH}${search}${hash}`;
  }
  return `${pathname}${search}${hash}` || input;
}

export function workspaceSectionsFor(type: CeleMarketBusinessType): readonly string[] {
  switch (type) {
    case "retailer":
      return ["profile", "storefront", "catalog", "inventory", "orders", "promotions", "analytics"];
    case "wholesaler":
      return ["profile", "catalog", "inventory", "wholesale", "rfq", "purchase_orders", "analytics"];
    case "service":
      return ["profile", "services", "bookings", "quotes", "availability", "reviews"];
    case "venue":
      return ["profile", "availability", "reservations", "bookings", "reviews"];
    case "rental":
      return ["profile", "inventory", "rentals", "availability", "returns"];
    case "professional":
      return ["profile", "services", "hire", "quotes", "bookings"];
    case "creator":
      return ["profile", "storefront", "digital", "affiliates", "campaigns"];
    case "multi":
      return [
        "profile",
        "storefront",
        "catalog",
        "inventory",
        "services",
        "bookings",
        "wholesale",
        "staff",
        "analytics",
      ];
  }
}
