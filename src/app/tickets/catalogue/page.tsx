import { Suspense } from "react";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { TicketCatalogueClient } from "@/components/ticketing-studio/ticket-catalogue-client";
import { dashboardPageCopy, dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return dashboardPageMetadata("ticketing.cat_title", "ticketing.cat_intro");
}

/**
 * Public ticket template catalogue — browse without an account,
 * same discovery pattern as /invitations/catalogue.
 */
export default async function PublicTicketCataloguePage() {
  const loading = await dashboardPageCopy("ticketing.cat_loading");
  return (
    <>
      <HeaderShell />
      <main className="min-h-app-viewport bg-[#FAF8F4] py-10 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Suspense fallback={<p className="text-sm text-slate-500">{loading}</p>}>
            <TicketCatalogueClient variant="public" />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
