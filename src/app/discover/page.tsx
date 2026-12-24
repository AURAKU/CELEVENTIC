export const dynamic = "force-dynamic";

import { HeaderShell } from "@/components/layout/header-shell";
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
