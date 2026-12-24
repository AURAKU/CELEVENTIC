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
    intro: "CeleFind is part of CeleYou, together with NFC, QR, and CelePalm. It manages connected devices and accessories. It does not invent a location.",
    premium: "A tracking-enabled CeleYou card is an optional premium device. Until that hardware is certified, location, Bluetooth, GPS, sound, and battery stay unavailable.",
    discovery: "Event, vendor, venue, and business discovery uses the existing Celeventic directories. CeleFind does not invent a place.",
    standardCard: "A standard passive card has NFC and a printed QR. GPS, Bluetooth, and Find My are unsupported.",
    lostMode: "Lost mode records that the owner marked an accessory missing. It does not broadcast a position.",
    previewOn: "The preview flag is on. Tracking networks stay unsupported for a standard card.",
    previewOff: "The preview flag is off. Registered-card recovery still does not simulate GPS.",
    cardsHeading: "Your registered cards",
    notMissing: "Not missing. No location is stored.",
    markedMissing: "Marked missing. No location is stored.",
    markedRecovered: "Marked recovered. No location is stored.",
    markMissing: "Mark missing",
    markRecovered: "Mark recovered",
    noCards: "No registered cards yet. CeleFind does not invent a card or a location.",
    cardsPageEmpty: "No cards on this page. CeleFind does not invent a card or a location.",
    unnamedCard: "Registered card",
    saveFailed: "The mark was not saved.",
    noLocation: "This mark does not store a location.",
    devicesHeading: "Your devices",
    devicesEmpty: "No devices registered yet. CeleFind does not invent a device or a location.",
    devicesPageEmpty: "No devices on this page. CeleFind does not invent a device or a location.",
    devicesNoLocation: "A device record stores the owner, class, and name. It does not store a location.",
    passiveNotTracker: "A standard passive card is not a live tracker.",
    registerDevice: "Register device",
    removeDevice: "Remove",
    deviceNameLabel: "Device name",
    deviceClassLabel: "Device class",
    recipientLabel: "Recipient user id",
    previewTransfer: "Preview transfer",
    confirmTransfer: "Confirm transfer",
    transferPreview: "Preview only. The owner would change. No location is copied.",
    transferDone: "The device was transferred. No location was copied.",
    deviceSaveFailed: "The device was not saved.",
    trustedLabel: "Trusted person user id",
    previewShare: "Preview share",
    confirmShare: "Share with trusted person",
    revokeShare: "Revoke share",
    sharePreview: "Preview only. They would see the device name. No location is copied.",
    shareDone: "Shared. They can see the device name. No location was copied.",
    shareRevoked: "Share revoked. They can no longer see this device.",
  },
  fr: {
    intro: "CeleFind fait partie de CeleYou, avec le NFC, le QR et CelePalm. Il gère les appareils et accessoires connectés. Il n'invente pas de position.",
    premium: "Une carte CeleYou avec suivi est une option premium. Tant que ce matériel n'est pas certifié, la position, le Bluetooth, le GPS, le son et la batterie restent indisponibles.",
    discovery: "La découverte d'événements, de prestataires, de lieux et d'entreprises utilise les annuaires Celeventic existants. CeleFind n'invente pas un lieu.",
    standardCard: "Une carte passive standard a le NFC et un QR imprimé. GPS, Bluetooth et Find My ne sont pas pris en charge.",
    lostMode: "Le mode perdu note que le propriétaire a signalé un accessoire manquant. Il ne diffuse pas de position.",
    previewOn: "L'aperçu est activé. Les réseaux de localisation restent non pris en charge pour une carte standard.",
    previewOff: "L'aperçu est désactivé. La récupération d'une carte enregistrée ne simule toujours pas le GPS.",
    cardsHeading: "Vos cartes enregistrées",
    notMissing: "Non signalée manquante. Aucune position n'est enregistrée.",
    markedMissing: "Signalée manquante. Aucune position n'est enregistrée.",
    markedRecovered: "Signalée retrouvée. Aucune position n'est enregistrée.",
    markMissing: "Signaler manquante",
    markRecovered: "Signaler retrouvée",
    noCards: "Aucune carte enregistrée. CeleFind n'invente ni carte ni position.",
    cardsPageEmpty: "Aucune carte sur cette page. CeleFind n'invente ni carte ni position.",
    unnamedCard: "Carte enregistrée",
    saveFailed: "La marque n'a pas été enregistrée.",
    noLocation: "Cette marque n'enregistre pas de position.",
    devicesHeading: "Vos appareils",
    devicesEmpty: "Aucun appareil enregistré. CeleFind n'invente ni appareil ni position.",
    devicesPageEmpty: "Aucun appareil sur cette page. CeleFind n'invente ni appareil ni position.",
    devicesNoLocation: "Un enregistrement d'appareil conserve le propriétaire, la classe et le nom. Il n'enregistre pas de position.",
    passiveNotTracker: "Une carte passive standard n'est pas un traceur en direct.",
    registerDevice: "Enregistrer l'appareil",
    removeDevice: "Retirer",
    deviceNameLabel: "Nom de l'appareil",
    deviceClassLabel: "Classe d'appareil",
    recipientLabel: "Identifiant du destinataire",
    previewTransfer: "Aperçu du transfert",
    confirmTransfer: "Confirmer le transfert",
    transferPreview: "Aperçu seulement. Le propriétaire changerait. Aucune position n'est copiée.",
    transferDone: "L'appareil a été transféré. Aucune position n'a été copiée.",
    deviceSaveFailed: "L'appareil n'a pas été enregistré.",
    trustedLabel: "Identifiant de la personne de confiance",
    previewShare: "Aperçu du partage",
    confirmShare: "Partager avec une personne de confiance",
    revokeShare: "Révoquer le partage",
    sharePreview: "Aperçu seulement. La personne verrait le nom de l'appareil. Aucune position n'est copiée.",
    shareDone: "Partagé. La personne voit le nom de l'appareil. Aucune position n'a été copiée.",
    shareRevoked: "Partage révoqué. La personne ne voit plus cet appareil.",
  },
  zh: {
    intro: "CeleFind 属于 CeleYou，与 NFC、二维码和 CelePalm 一起使用。它管理已连接的设备和配件。它不会编造位置。",
    premium: "具备追踪能力的 CeleYou 卡片是可选的高级设备。在该硬件获得认证之前，位置、蓝牙、GPS、声音和电量都不可用。",
    discovery: "活动、服务商、场地和商家的发现使用现有的 Celeventic 目录。CeleFind 不会编造地点。",
    standardCard: "标准被动卡片具备 NFC 和印刷二维码。不支持 GPS、蓝牙和 Find My。",
    lostMode: "丢失模式只记录持有人标记配件丢失。它不会广播位置。",
    previewOn: "预览开关已打开。标准卡片的追踪网络仍然不受支持。",
    previewOff: "预览开关已关闭。已登记卡片的找回仍然不会模拟 GPS。",
    cardsHeading: "你已登记的卡片",
    notMissing: "未标记丢失。不保存位置。",
    markedMissing: "已标记丢失。不保存位置。",
    markedRecovered: "已标记找回。不保存位置。",
    markMissing: "标记丢失",
    markRecovered: "标记找回",
    noCards: "还没有已登记的卡片。CeleFind 不会编造卡片或位置。",
    cardsPageEmpty: "此页没有卡片。CeleFind 不会编造卡片或位置。",
    unnamedCard: "已登记卡片",
    saveFailed: "标记没有保存。",
    noLocation: "此标记不保存位置。",
    devicesHeading: "你的设备",
    devicesEmpty: "还没有已登记的设备。CeleFind 不会编造设备或位置。",
    devicesPageEmpty: "此页没有设备。CeleFind 不会编造设备或位置。",
    devicesNoLocation: "设备记录只保存持有人、类别和名称。它不保存位置。",
    passiveNotTracker: "标准被动卡片不是实时追踪器。",
    registerDevice: "登记设备",
    removeDevice: "移除",
    deviceNameLabel: "设备名称",
    deviceClassLabel: "设备类别",
    recipientLabel: "接收人用户编号",
    previewTransfer: "预览转移",
    confirmTransfer: "确认转移",
    transferPreview: "仅预览。持有人将会变更。不会复制位置。",
    transferDone: "设备已转移。没有复制位置。",
    deviceSaveFailed: "设备没有保存。",
    trustedLabel: "受信任人用户编号",
    previewShare: "预览共享",
    confirmShare: "共享给受信任的人",
    revokeShare: "撤销共享",
    sharePreview: "仅预览。对方将看到设备名称。不会复制位置。",
    shareDone: "已共享。对方可以看到设备名称。没有复制位置。",
    shareRevoked: "已撤销共享。对方无法再看到此设备。",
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
