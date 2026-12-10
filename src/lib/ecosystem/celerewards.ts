/**
 * CeleRewards product identity.
 * Incentives are not funded here. This module does not store points,
 * post a journal, or convert a reward into money.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

export const CELEREWARDS_PRODUCT_NAME = "CeleRewards";
export const CELEREWARDS_DASHBOARD_PATH = "/dashboard/celerewards";

const COPY = {
  en: {
    intro: "CeleRewards is the loyalty name for funded incentives. No points balance is stored yet.",
    gated: "A reward is not cash, a wallet credit, or a ticket. Funding stays gated.",
    previewOn: "The preview flag is on. It still does not create a balance.",
    previewOff: "The preview flag is off. There is nothing to redeem.",
  },
  fr: {
    intro: "CeleRewards est le nom de fidélité pour des avantages financés. Aucun solde de points n'est encore enregistré.",
    gated: "Une récompense n'est ni de l'argent, ni un crédit de portefeuille, ni un billet. Le financement reste fermé.",
    previewOn: "L'aperçu est activé. Il ne crée toujours pas de solde.",
    previewOff: "L'aperçu est désactivé. Il n'y a rien à échanger.",
  },
  zh: {
    intro: "CeleRewards 是已出资奖励的忠诚度名称。目前还没有存储积分余额。",
    gated: "奖励不是现金、钱包入账或门票。出资仍然关闭。",
    previewOn: "预览开关已打开。它仍然不会创建余额。",
    previewOff: "预览开关已关闭。没有可兑换的内容。",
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
