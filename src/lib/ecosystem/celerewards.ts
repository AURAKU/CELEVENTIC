/**
 * CeleRewards product identity.
 * Points are stored in the non-cash CeleRewards tables, not in this copy module.
 * A new account opens at zero. Points do not post to the CeleWallet journal,
 * and redemption does not move GHS.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

export const CELEREWARDS_OPENING_BALANCE_POINTS = 0;
export const CELEREWARDS_POINTS_ARE_CASH = false;
export const CELEREWARDS_REDEMPTION_MOVES_GHS = false;

export const CELEREWARDS_PRODUCT_NAME = "CeleRewards";
export const CELEREWARDS_DASHBOARD_PATH = "/dashboard/celerewards";

const COPY = {
  en: {
    intro:
      "CeleRewards stores non-cash points. A new account opens at zero. Points do not post to the CelePay wallet.",
    gated: "A reward is not cash, a wallet credit, or a ticket. Redemption does not move GHS. Funding stays gated.",
    previewOn: "The preview flag is on. The points balance still opens at zero.",
    previewOff: "The preview flag is off. The points balance still opens at zero.",
  },
  fr: {
    intro:
      "CeleRewards enregistre des points non monétaires. Un nouveau compte s'ouvre à zéro. Les points ne sont pas inscrits dans le portefeuille CelePay.",
    gated:
      "Une récompense n'est ni de l'argent, ni un crédit de portefeuille, ni un billet. L'échange ne déplace pas de GHS. Le financement reste fermé.",
    previewOn: "L'aperçu est activé. Le solde de points s'ouvre toujours à zéro.",
    previewOff: "L'aperçu est désactivé. Le solde de points s'ouvre toujours à zéro.",
  },
  zh: {
    intro: "CeleRewards 存储非现金积分。新账户从零开始。积分不会记入 CelePay 钱包。",
    gated: "奖励不是现金、钱包入账或门票。兑换不会划转加纳塞地。出资仍然关闭。",
    previewOn: "预览开关已打开。积分余额仍然从零开始。",
    previewOff: "预览开关已关闭。积分余额仍然从零开始。",
  },
} as const;

export type CeleRewardsCopyKey = keyof (typeof COPY)["en"];

export function celerewardsCopy(key: CeleRewardsCopyKey, locale: AppLocale | string): string {
  const code = isAppLocale(locale) ? locale : "en";
  return COPY[code][key];
}

export function celerewardsPlaceholdersMatch(): boolean {
  const keys = Object.keys(COPY.en) as CeleRewardsCopyKey[];
  return (["fr", "zh"] as const).every((locale) => keys.every((key) => COPY[locale][key].length > 0));
}
