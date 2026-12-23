"use client";

import { useCallback } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { memorybookMessage, type MemorybookMessageKey } from "@/lib/i18n/memorybook-messages";

/** UI chrome only. Book sentences are rendered as the family wrote them. */
export function useMemorybookCopy() {
  const { locale } = useLocale();
  return useCallback(
    (key: MemorybookMessageKey, params?: Record<string, string | number>) => memorybookMessage(locale, key, params),
    [locale]
  );
}
