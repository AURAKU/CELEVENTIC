import type { Metadata } from "next";
import { Suspense } from "react";
import { HeaderShell } from "@/components/layout/header-shell";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { HomeDock } from "@/components/landing/home-dock";
import dynamic from "next/dynamic";
const HowItWorks = dynamic(() => import("@/components/landing/how-it-works").then((m) => m.HowItWorks), { ssr: true });
import { EventCategories } from "@/components/landing/event-categories";
import { InvitationExperience } from "@/components/landing/invitation-experience";
import { Pricing } from "@/components/landing/pricing";
import { HomeCta } from "@/components/landing/home-cta";
import { Footer } from "@/components/layout/footer";
import { PageLoaderClient } from "@/components/ui/page-loader-client";

export const revalidate = 300;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default async function HomePage() {
  return (
    <>
      <HeaderShell />
      <div className="pb-24 md:pb-0">
        <main className="page-scaffold min-w-0 overflow-x-hidden">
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
      <HomeDock />
    </>
  );
}
