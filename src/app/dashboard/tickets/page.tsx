import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { TicketCatalogueClient } from "@/components/ticketing-studio/ticket-catalogue-client";
import { dashboardPageCopy, dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return dashboardPageMetadata("ticketing.cat_title");
}

/**
 * Primary Ticketing destination: template catalogue (design-first),
 * matching the Invitation Catalogue discovery pattern.
 * Organizer sales management lives at /dashboard/tickets/manage.
 */
export default async function TicketsCataloguePage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/dashboard/tickets");
  }

  const loading = await dashboardPageCopy("dashboard.wrap_tickets_loading");
  return (
    <div className="space-y-4">
      <AppFamilyNav family="events" />
      <Suspense fallback={<p className="text-sm text-slate-500">{loading}</p>}>
        <TicketCatalogueClient />
      </Suspense>
    </div>
  );
}
