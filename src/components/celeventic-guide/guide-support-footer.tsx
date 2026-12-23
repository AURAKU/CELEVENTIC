"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import {
  GUIDE_SUPPORT_CONTACT,
  guideSupportCallHref,
  guideSupportWhatsAppUrl,
} from "@/lib/celeventic-guide/support-contact";

export function GuideSupportFooter() {
  const { t } = useLocale();
  return (
    <p className="text-center text-sm text-slate-500 pb-4">
      {t("guide.support_still")}
      <span className="font-medium text-slate-700">{t("guide.support_customer")}</span>
      {t("guide.support_email")}
      <a href="mailto:support@celeventic.com" className="text-brand-700 hover:underline">
        support@celeventic.com
      </a>
      {t("guide.support_call")}
      <a href={guideSupportCallHref()} className="text-brand-700 hover:underline font-medium">
        {GUIDE_SUPPORT_CONTACT.displayPhone}
      </a>
      {t("guide.support_or")}
      <a
        href={guideSupportWhatsAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="text-brand-700 hover:underline"
      >
        {t("guide.support_chat")}
      </a>
      .
    </p>
  );
}
