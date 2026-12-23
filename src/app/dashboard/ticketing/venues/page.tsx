import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { VenueLayoutsClient } from "./venue-layouts-client";

export const dynamic = "force-dynamic";

export default async function VenueLayoutsPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/ticketing/venues");
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">TIX-2</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Venue layouts</h1>
        <p className="text-sm text-slate-600">
          Dedicated stadium / cinema / theatre inventory — separate from wedding guest seating
          arrangements.
        </p>
      </div>
      <VenueLayoutsClient />
    </div>
  );
}
