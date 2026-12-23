"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { formatInvitationDateParts } from "@/lib/invitation-templates";

export function useInvitationDateParts(dateStr: string) {
  const { locale } = useLocale();
  return formatInvitationDateParts(dateStr, locale);
}
