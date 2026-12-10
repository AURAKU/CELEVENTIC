/**
 * CeleFind product identity.
 * Recovery is capability-honest: a standard passive card has NFC and QR,
 * and does not gain GPS, Bluetooth, or a tracking network from this module.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";
import { buildPassiveNtag213Manifest } from "@/lib/ecosystem/device-capabilities";

export const CELEFIND_PRODUCT_NAME = "CeleFind";
export const CELEFIND_DASHBOARD_PATH = "/dashboard/celefind";

const COPY = {
  en: {
    intro: "CeleFind manages CeleYou cards and accessories you already registered. It does not invent a location.",
    standardCard: "A standard passive card has NFC and a printed QR. GPS, Bluetooth, and Find My are unsupported.",
    lostMode: "Lost mode records that the owner marked an accessory missing. It does not broadcast a position.",
    previewOn: "The preview flag is on. Tracking networks stay unsupported for a standard card.",
    previewOff: "The preview flag is off. Registered-card recovery still does not simulate GPS.",
  },
  fr: {
    intro: "CeleFind gère les cartes et accessoires CeleYou déjà enregistrés. Il n'invente pas de position.",
    standardCard: "Une carte passive standard a le NFC et un QR imprimé. GPS, Bluetooth et Find My ne sont pas pris en charge.",
    lostMode: "Le mode perdu note que le propriétaire a signalé un accessoire manquant. Il ne diffuse pas de position.",
    previewOn: "L'aperçu est activé. Les réseaux de localisation restent non pris en charge pour une carte standard.",
    previewOff: "L'aperçu est désactivé. La récupération d'une carte enregistrée ne simule toujours pas le GPS.",
  },
  zh: {
    intro: "CeleFind 管理你已经登记的 CeleYou 卡片和配件。它不会编造位置。",
    standardCard: "标准被动卡片具备 NFC 和印刷二维码。不支持 GPS、蓝牙和 Find My。",
    lostMode: "丢失模式只记录持有人标记配件丢失。它不会广播位置。",
    previewOn: "预览开关已打开。标准卡片的追踪网络仍然不受支持。",
    previewOff: "预览开关已关闭。已登记卡片的找回仍然不会模拟 GPS。",
  },
} as const;

export type CeleFindCopyKey = keyof (typeof COPY)["en"];

export function celefindCopy(key: CeleFindCopyKey, locale: AppLocale | string): string {
  const code = isAppLocale(locale) ? locale : "en";
  return COPY[code][key];
}

export function celefindPlaceholdersMatch(): boolean {
  const keys = Object.keys(COPY.en) as CeleFindCopyKey[];
  return (["fr", "zh"] as const).every((locale) => keys.every((key) => COPY[locale][key].length > 0));
}

/** Facts shown on the CeleFind page for a standard passive card. */
export function standardCardRecoveryFacts() {
  const manifest = buildPassiveNtag213Manifest("CELEYOU_CARD", true);
  return {
    passiveNfc: manifest.passiveNfc,
    qrRecovery: manifest.qrRecovery,
    gps: manifest.gps,
    bleNearbyDiscovery: manifest.bleNearbyDiscovery,
    appleFindMy: manifest.appleFindMy,
    googleFindHub: manifest.googleFindHub,
  };
}
