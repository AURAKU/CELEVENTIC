import { Suspense } from "react";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { TicketCatalogueClient } from "@/components/ticketing-studio/ticket-catalogue-client";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicPageMetadata({
  title: "Ticket Design Templates & Ticketing Studio",
  description:
    "Browse premium ticket templates, design branded passes, and sell tickets with honest checkout states on Celeventic.",
  canonicalPath: "/tickets/catalogue",
});

export const dynamic = "force-dynamic";

/**
 * Public ticket template catalogue — browse without an account,
 * same discovery pattern as /invitations/catalogue.
 */
export default function PublicTicketCataloguePage() {
  return (
    <>
      <HeaderShell />
      <main className="min-h-app-viewport bg-[#FAF8F4] py-10 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Suspense fallback={<p className="text-sm text-slate-500">Loading ticket templates…</p>}>
            <TicketCatalogueClient variant="public" />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
