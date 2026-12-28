import type { TranslationSeed } from "@/lib/i18n/default-translations";
import { SEED_HARDWARE_PRODUCTS } from "@/lib/celeyou-hardware/catalogue-seed";

type LocalizedCopy = { en: string; fr: string; zh: string };
type ProductCopy = {
  name: LocalizedCopy;
  summary: LocalizedCopy;
  description: LocalizedCopy;
};

export const HARDWARE_PRODUCT_COPY: Record<string, ProductCopy> = {
  hw_basic_matte_black: {
    name: {
      en: "CeleYou Personalized NFC Identity Card — Matte Black",
      fr: "Carte d'identité NFC personnalisée CeleYou — Noir mat",
      zh: "CeleYou 个性化 NFC 身份卡 — 哑光黑",
    },
    summary: {
      en: "Personalized cardholder design, genuine Smart QR, public profile link, and NFC tap-to-share.",
      fr: "Visuel personnalisé du titulaire, Smart QR authentique, lien de profil public et partage NFC par contact.",
      zh: "个性化持卡人设计、正品 Smart QR、公开资料链接，以及 NFC 轻触分享。",
    },
    description: {
      en: "A basic CeleYou identity card. Print uses the cardholder design. The QR and NFC destination stay on the existing public profile. Profile content can change later without reprinting a new identity URL.",
      fr: "Une carte d'identité CeleYou de base. L'impression reprend le visuel du titulaire. Le QR et la destination NFC restent sur le profil public existant. Le contenu du profil peut changer plus tard sans réimprimer une nouvelle URL d'identité.",
      zh: "基础 CeleYou 身份卡。印刷使用持卡人设计。二维码与 NFC 目标保持在现有公开资料上。之后可更改资料内容，无需重印新的身份链接。",
    },
  },
  hw_basic_pearl_white: {
    name: {
      en: "CeleYou Personalized NFC Identity Card — Pearl White",
      fr: "Carte d'identité NFC personnalisée CeleYou — Blanc perle",
      zh: "CeleYou 个性化 NFC 身份卡 — 珍珠白",
    },
    summary: {
      en: "Same identity features as the matte black card, pearl white PVC finish.",
      fr: "Mêmes fonctions d'identité que la carte noir mat, finition PVC blanc perle.",
      zh: "与哑光黑卡相同的身份功能，珍珠白 PVC 表面。",
    },
    description: {
      en: "Personalized CeleYou identity card in pearl white. Genuine QR, public profile link, and NFC tap-to-share.",
      fr: "Carte d'identité CeleYou personnalisée en blanc perle. QR authentique, lien de profil public et partage NFC par contact.",
      zh: "珍珠白个性化 CeleYou 身份卡。正品二维码、公开资料链接，以及 NFC 轻触分享。",
    },
  },
  hw_basic_metal_gold: {
    name: {
      en: "CeleYou Personalized NFC Identity Card — Brushed Gold Hybrid",
      fr: "Carte d'identité NFC personnalisée CeleYou — Hybride or brossé",
      zh: "CeleYou 个性化 NFC 身份卡 — 拉丝金混合材质",
    },
    summary: {
      en: "Hybrid metal identity card with the same QR, profile link, and NFC tap-to-share.",
      fr: "Carte d'identité métal hybride avec le même QR, lien de profil et partage NFC par contact.",
      zh: "混合金属身份卡，具备相同的二维码、资料链接与 NFC 轻触分享。",
    },
    description: {
      en: "Stainless hybrid metal card with PVC insert for NFC. Personalization, genuine QR, and public profile link.",
      fr: "Carte métal hybride inox avec insert PVC pour le NFC. Personnalisation, QR authentique et lien de profil public.",
      zh: "不锈钢混合金属卡，内嵌 PVC 以支持 NFC。个性化、正品二维码与公开资料链接。",
    },
  },
  hw_tracking_card: {
    name: {
      en: "CeleYou Tracking-Enabled Personalized NFC Card",
      fr: "Carte NFC personnalisée CeleYou avec suivi",
      zh: "CeleYou 支持追踪的个性化 NFC 卡",
    },
    summary: {
      en: "Basic identity features plus verified CeleFind passive lost-and-found. Live Find My and GPS are not advertised.",
      fr: "Fonctions d'identité de base plus CeleFind passif vérifié. Find My en direct et GPS ne sont pas annoncés.",
      zh: "基础身份功能，外加已验证的 CeleFind 被动失物招领。不宣传实时 Find My 与 GPS。",
    },
    description: {
      en: "Includes personalized design, Smart QR, public profile, and NFC tap-to-share. Finding features are limited to verified CeleFind passive recovery: lost mode, finder contact, and recovery history. Apple Find My, Google Find Hub, battery, and live location stay unavailable until certified.",
      fr: "Comprend le visuel personnalisé, Smart QR, profil public et partage NFC par contact. La recherche se limite à la récupération passive CeleFind vérifiée : mode perdu, contact du trouveur et historique. Apple Find My, Google Find Hub, batterie et position en direct restent indisponibles tant qu'ils ne sont pas certifiés.",
      zh: "包含个性化设计、Smart QR、公开资料与 NFC 轻触分享。查找功能仅限已验证的 CeleFind 被动找回：丢失模式、拾获者联系与找回记录。在获得认证前，Apple Find My、Google Find Hub、电池与实时位置均不可用。",
    },
  },
  hw_nfc_ring: {
    name: { en: "CeleYou NFC Ring", fr: "Bague NFC CeleYou", zh: "CeleYou NFC 戒指" },
    summary: {
      en: "Wearable NFC tap-to-share mapped to a CeleYou public profile.",
      fr: "NFC portable à partager par contact, lié à un profil public CeleYou.",
      zh: "可穿戴 NFC 轻触分享，映射到 CeleYou 公开资料。",
    },
    description: {
      en: "NFC ring programmed with a stable /n/{token} destination. Profile updates do not require rewriting a new identity URL.",
      fr: "Bague NFC programmée avec une destination /n/{token} stable. Les mises à jour du profil n'exigent pas de réécrire une nouvelle URL d'identité.",
      zh: "NFC 戒指写入稳定的 /n/{token} 目标。更新资料无需改写新的身份链接。",
    },
  },
  hw_wristband: {
    name: { en: "CeleYou NFC Wristband", fr: "Bracelet NFC CeleYou", zh: "CeleYou NFC 腕带" },
    summary: {
      en: "NFC wristband for tap-to-share.",
      fr: "Bracelet NFC pour le partage par contact.",
      zh: "用于轻触分享的 NFC 腕带。",
    },
    description: {
      en: "Programmed with the owner public NFC URL. No tracking claim.",
      fr: "Programmé avec l'URL NFC publique du titulaire. Aucune promesse de suivi.",
      zh: "写入持有人的公开 NFC 链接。不作追踪承诺。",
    },
  },
  hw_keychain: {
    name: { en: "CeleYou NFC Keychain", fr: "Porte-clés NFC CeleYou", zh: "CeleYou NFC 钥匙扣" },
    summary: {
      en: "NFC keychain tap-to-share.",
      fr: "Porte-clés NFC à partager par contact.",
      zh: "NFC 钥匙扣轻触分享。",
    },
    description: {
      en: "Stable NFC destination to the assigned CeleYou profile.",
      fr: "Destination NFC stable vers le profil CeleYou attribué.",
      zh: "指向已指定 CeleYou 资料的稳定 NFC 目标。",
    },
  },
  hw_sticker_ntag213: {
    name: { en: "CeleYou Epoxy NFC Sticker Tag", fr: "Autocollant NFC époxy CeleYou", zh: "CeleYou 环氧 NFC 贴纸标签" },
    summary: {
      en: "25 mm epoxy NFC sticker for tap-to-share.",
      fr: "Autocollant NFC époxy 25 mm pour le partage par contact.",
      zh: "用于轻触分享的 25 毫米环氧 NFC 贴纸。",
    },
    description: {
      en: "Matches the production SKU already used by the CeleYou Production Hub.",
      fr: "Correspond au SKU de production déjà utilisé par le hub de production CeleYou.",
      zh: "与 CeleYou 生产中心已使用的生产 SKU 一致。",
    },
  },
  hw_tracking_accessory: {
    name: {
      en: "CeleYou Compatible Tracking Accessory",
      fr: "Accessoire de suivi compatible CeleYou",
      zh: "CeleYou 兼容追踪配件",
    },
    summary: {
      en: "Reserved catalogue row. Live network tracking is not sold as available.",
      fr: "Ligne de catalogue réservée. Le suivi réseau en direct n'est pas vendu comme disponible.",
      zh: "预留目录项。实时网络追踪不以可售状态出售。",
    },
    description: {
      en: "This accessory is listed so admins can configure a future certified tracker. Until certification, it stays preorder/out of stock and does not advertise Find My, Find Hub, GPS, battery, or sound.",
      fr: "Cet accessoire est listé pour que les admins puissent configurer un futur traceur certifié. Tant qu'il n'est pas certifié, il reste en précommande ou en rupture et n'annonce ni Find My, ni Find Hub, ni GPS, ni batterie, ni son.",
      zh: "列出此配件以便管理员配置未来经认证的追踪器。在认证之前，它保持预订或缺货，且不宣传 Find My、Find Hub、GPS、电池或声音。",
    },
  },
  hw_counter_stand: {
    name: {
      en: "CeleYou NFC Business Counter Stand",
      fr: "Présentoir de comptoir NFC CeleYou",
      zh: "CeleYou NFC 商务柜台展示架",
    },
    summary: {
      en: "Counter stand with NFC tap and printed QR for a public CeleYou.",
      fr: "Présentoir de comptoir avec contact NFC et QR imprimé pour un CeleYou public.",
      zh: "带 NFC 轻触与印刷二维码的柜台展示架，用于公开 CeleYou。",
    },
    description: {
      en: "Place on a desk or counter. Guests tap or scan to open the assigned public profile.",
      fr: "À poser sur un bureau ou un comptoir. Les invités touchent ou scannent pour ouvrir le profil public attribué.",
      zh: "放在桌面或柜台上。宾客轻触或扫码即可打开已指定的公开资料。",
    },
  },
  hw_smart_accessory: {
    name: {
      en: "CeleYou Supported Smart Accessory",
      fr: "Accessoire intelligent pris en charge CeleYou",
      zh: "CeleYou 支持的智能配件",
    },
    summary: {
      en: "Admin-configurable supported accessory. Capabilities must be verified before publish.",
      fr: "Accessoire pris en charge configurable par l'admin. Les capacités doivent être vérifiées avant publication.",
      zh: "可由管理员配置的支持配件。发布前必须验证能力。",
    },
    description: {
      en: "Placeholder catalogue family for supported smart accessories. Admins add verified rows without a code change.",
      fr: "Famille de catalogue provisoire pour les accessoires intelligents pris en charge. Les admins ajoutent des lignes vérifiées sans changement de code.",
      zh: "支持智能配件的占位目录系列。管理员无需改代码即可添加已验证条目。",
    },
  },
  hw_corporate: {
    name: {
      en: "CeleYou Corporate / Custom-Branded NFC",
      fr: "NFC CeleYou entreprise / marque personnalisée",
      zh: "CeleYou 企业 / 定制品牌 NFC",
    },
    summary: {
      en: "Bulk personalized cards with corporate artwork approval before production.",
      fr: "Cartes personnalisées en volume avec validation du visuel entreprise avant production.",
      zh: "批量个性化卡片，生产前需批准企业图稿。",
    },
    description: {
      en: "Upload a cardholder list. Each item keeps its own personalization. Production waits for payment confirmation and artwork approval.",
      fr: "Téléversez une liste de titulaires. Chaque article conserve sa personnalisation. La production attend la confirmation du paiement et la validation du visuel.",
      zh: "上传持卡人名单。每件商品保留各自的个性化。生产需等待付款确认与图稿批准。",
    },
  },
  hw_future: {
    name: { en: "CeleYou Future Hardware", fr: "Matériel CeleYou à venir", zh: "CeleYou 后续硬件" },
    summary: {
      en: "Not for sale. Reserved so admins can publish a future device without a code change.",
      fr: "Pas à vendre. Réservé pour que les admins puissent publier un futur appareil sans changement de code.",
      zh: "不出售。预留以便管理员无需改代码即可发布未来设备。",
    },
    description: {
      en: "Discontinued/unpublished until a real product, stock, and verified capabilities exist.",
      fr: "Arrêté/non publié tant qu'un vrai produit, un stock et des capacités vérifiées n'existent pas.",
      zh: "在真实产品、库存与已验证能力齐备之前，保持停售/未发布。",
    },
  },
};

const SLUG_TO_ID = new Map(SEED_HARDWARE_PRODUCTS.map((product) => [product.slug, product.id]));

export function hardwareProductCopyKey(
  productId: string,
  field: "name" | "summary" | "description"
): string {
  return `celeyou.hw_${productId}_${field}`;
}

export function localizeHardwareProductField(
  productIdOrSlug: string,
  field: "name" | "summary" | "description",
  fallback: string,
  t: (key: string) => string
): string {
  const productId = HARDWARE_PRODUCT_COPY[productIdOrSlug]
    ? productIdOrSlug
    : SLUG_TO_ID.get(productIdOrSlug) ?? productIdOrSlug;
  const key = hardwareProductCopyKey(productId, field);
  const value = t(key);
  return !value || value === key ? fallback : value;
}

export function hardwareProductCopySeeds(): TranslationSeed[] {
  return Object.entries(HARDWARE_PRODUCT_COPY).flatMap(([id, copy]) =>
    (["name", "summary", "description"] as const).map((field) => ({
      namespace: "celeyou",
      key: `hw_${id}_${field}`,
      enValue: copy[field].en,
      frValue: copy[field].fr,
    }))
  );
}

export function hardwareProductCopyZh(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(HARDWARE_PRODUCT_COPY).flatMap(([id, copy]) =>
      (["name", "summary", "description"] as const).map((field) => [
        hardwareProductCopyKey(id, field),
        copy[field].zh,
      ])
    )
  );
}
