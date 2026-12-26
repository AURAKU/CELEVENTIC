import type { Metadata } from "next";
import { Suspense } from "react";
import { HeaderShell } from "@/components/layout/header-shell";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import dynamic from "next/dynamic";
const HowItWorks = dynamic(() => import("@/components/landing/how-it-works").then((m) => m.HowItWorks), { ssr: true });
import { EventCategories } from "@/components/landing/event-categories";
import { InvitationExperience } from "@/components/landing/invitation-experience";
import { Pricing } from "@/components/landing/pricing";
import { HomeCta } from "@/components/landing/home-cta";
import { Footer } from "@/components/layout/footer";
import { PageLoaderClient } from "@/components/ui/page-loader-client";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { SEO_HOME_DESCRIPTION, SEO_HOME_TITLE } from "@/lib/seo/constants";
import { JsonLd, organizationJsonLdFromCorporate, webSiteJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { toPublicCorporateIdentity } from "@/lib/corporate-identity/public";

export const revalidate = 300;

export const metadata: Metadata = buildPublicPageMetadata({
  title: SEO_HOME_TITLE,
  description: SEO_HOME_DESCRIPTION,
  canonicalPath: "/",
  absoluteTitle: true,
});

export default async function HomePage() {
  const corporate = toPublicCorporateIdentity();
  return (
    <>
      <JsonLd
        data={[
          organizationJsonLdFromCorporate(corporate),
          webSiteJsonLd(),
          webPageJsonLd({
            name: SEO_HOME_TITLE,
            description: SEO_HOME_DESCRIPTION,
            path: "/",
          }),
        ]}
      />
      <HeaderShell />
      <div className="pb-24 md:pb-28">
        <main className="page-scaffold min-w-0">
          <Features />
          <Hero />
          <InvitationExperience />
          <HowItWorks />
          <EventCategories />
          <Suspense fallback={<PageLoaderClient labelKey="landing.loading_pricing" className="py-28" />}>
            <Pricing />
          </Suspense>
          <HomeCta />
        </main>
        <Footer />
      </div>
    </>
  );
}