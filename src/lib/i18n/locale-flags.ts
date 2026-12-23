import type { AppLocale } from "./constants";
import type { DisplayCurrency } from "@/lib/commerce/constants";

/** Text marks. Flag emoji do not render in the desktop language selector. */
export const LOCALE_FLAGS: Record<AppLocale, string> = {
  en: "EN",
  fr: "FR",
  zh: "中文",
};

export const CURRENCY_FLAGS: Record<DisplayCurrency, string> = {
  GHS: "GHS",
  USD: "USD",
  GBP: "GBP",
  CNY: "CNY",
};
