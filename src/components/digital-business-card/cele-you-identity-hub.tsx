"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";

const LINKS = [
  { href: "/dashboard/business-card", key: "celeyou.cta_primary", fallback: "Cards" },
  { href: "/celeyou/shop", key: "celeyou.shop_nav", fallback: "Shop devices" },
  { href: "/dashboard/business-card/devices", key: "celeyou.devices_nav", fallback: "My devices" },
  { href: "/dashboard/business-card/nfc", key: "celeyou.studio_nfc_title", fallback: "NFC & QR" },
  { href: "/dashboard/celeid/celepalm", key: "celeyou.cta_primary", fallback: "CelePalm" },
  { href: "/dashboard/privacy-center", key: "celeyou.cta_primary", fallback: "Privacy & security" },
] as const;

/**
 * CeleYou customer identity hub. Platform identification, not a government credential.
 * Historical CelePalm and privacy URLs stay valid.
 */
export function CeleYouIdentityHub() {
  const { t } = useLocale();
  return (
    <section
      aria-label="CeleYou identity"
      className="rounded-2xl border border-[#0B8A83]/16 bg-white px-4 py-3 dark:border-teal-800 dark:bg-slate-950"
    >
      <div className="flex flex-wrap gap-2">
        {LINKS.map((item) => {
          const translated = t(item.key);
          const label =
            item.href === "/celeyou/shop" || item.href === "/dashboard/business-card/devices"
              ? translated
              : item.fallback;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 hover:border-[#0B8A83] hover:text-[#0B8A83] dark:border-slate-700 dark:text-slate-100"
            >
              {label}
            </Link>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        CeleYou is your digital card and platform identification. It is not a government identity
        credential. Existing card links, QR codes, and NFC mappings stay the same.
      </p>
    </section>
  );
}
