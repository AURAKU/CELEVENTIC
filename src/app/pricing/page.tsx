import { Suspense } from "react";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { Pricing } from "@/components/landing/pricing";
import { PageLoaderClient } from "@/components/ui/page-loader-client";

import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicPageMetadata({
  title: "Pricing — Invitations & Event Packages",
  description: "Celeventic invitation and event packages, transparent pricing in GHS, USD, and GBP.",
  canonicalPath: "/pricing",
});

export default function PricingPage() {
  return (
    <>
      <HeaderShell />
      <main className="overflow-x-hidden pb-16 pt-4">
        <h1 className="sr-only">Pricing</h1>
        <Suspense fallback={<PageLoaderClient labelKey="landing.loading_pricing" className="py-28" />}>
          <Pricing />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
