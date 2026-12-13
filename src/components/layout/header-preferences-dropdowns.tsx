"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { useCurrency } from "@/components/commerce/currency-provider";
import { DISPLAY_CURRENCIES, type DisplayCurrency } from "@/lib/commerce/constants";
import type { AppLocale } from "@/lib/i18n/constants";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface HeaderPreferencesDropdownsProps {
  className?: string;
  compact?: boolean;
}

const CURRENCIES: DisplayCurrency[] = [...DISPLAY_CURRENCIES];

/** Compact language + currency dropdowns for dashboard/marketing headers */
export function HeaderPreferencesDropdowns({
  className,
  compact = false,
}: HeaderPreferencesDropdownsProps) {
  const { locale, setLocale, labels, availableLocales, t } = useLocale();
  const { currency, setCurrency, loading: ratesLoading } = useCurrency();

  return (
    <div className={cn("flex items-center gap-1.5 shrink-0", className)}>
      {availableLocales.length > 1 && (
        <Select value={locale} onValueChange={(v) => setLocale(v as AppLocale)}>
          <SelectTrigger
            className={cn(
              "h-9 w-auto min-w-[4.5rem] gap-1 border-slate-200/80 bg-white/90 px-2.5 text-xs font-semibold touch-manipulation",
              compact && "h-10 min-h-[44px] sm:min-h-9"
            )}
            aria-label={t("header.language")}
          >
            <SelectValue>
              <span>{locale === "zh" ? labels.zh : locale.toUpperCase()}</span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            {availableLocales.map((code) => (
              <SelectItem key={code} value={code}>
                <span>{compact ? (code === "zh" ? labels.zh : code.toUpperCase()) : labels[code]}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Select
        value={currency}
        onValueChange={(v) => setCurrency(v as DisplayCurrency)}
        disabled={ratesLoading}
      >
        <SelectTrigger
          className={cn(
            "h-9 w-auto min-w-[4.5rem] gap-1 border-slate-200/80 bg-white/90 px-2.5 text-xs font-semibold touch-manipulation",
            compact && "h-10 min-h-[44px] sm:min-h-9",
            ratesLoading && "opacity-70"
          )}
          aria-label={t("header.currency")}
        >
          <SelectValue>
            <span>{currency}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
          {CURRENCIES.map((c) => (
            <SelectItem key={c} value={c}>
              <span>{c}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
