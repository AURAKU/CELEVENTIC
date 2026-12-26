import { MarketplaceClient } from "./marketplace-client";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";

import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicPageMetadata({
  title: "Event Vendors & Venues — CeleMarket",
  description:
    "Vendors list work, services, rate cards, and quotes. Hosts find them here, connect, and hire on CeleMarket. Existing vendor links stay in place.",
  canonicalPath: "/marketplace",
});

export default async function MarketplacePage() {
  const { locale } = await getSafeServerI18nState();
  return (
    <>
      <HeaderShell />
      <p className="bg-amber-50 px-4 py-3 text-center text-sm text-amber-950">
        <a href="/celemarket" className="font-semibold underline">
          {celemarketCopy("product", locale)}
        </a>
        {" · "}
        {celemarketCopy("vendorsPreserved", locale)}
      </p>
      <MarketplaceClient />
      <Footer />
    </>
  );
}
