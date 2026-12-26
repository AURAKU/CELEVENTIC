export const dynamic = "force-dynamic";

import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { HeaderShell } from "@/components/layout/header-shell";

export const metadata = buildPublicPageMetadata({
  title: "Discover Events & Services",
  description:
    "Find public events, tickets, and celebration services on Celeventic. Browse what hosts have published — no fabricated listings.",
  canonicalPath: "/discover",
});
import { Footer } from "@/components/layout/footer";
import { DiscoverEventsClient } from "./discover-events-client";

export default function PublicDiscoverPage() {
  return (
    <>
      <HeaderShell />
      <main className="min-h-app-viewport bg-mesh pb-24 md:pb-28">
        <DiscoverEventsClient />
      </main>
      <Footer />
    </>
  );
}
