import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { TicketingStudioClient } from "@/components/dashboard/ticketing-studio-client";

export const dynamic = "force-dynamic";

/**
 * Organizer ticketing management (classes, sales, promos, admission stats).
 * Separate from the primary template catalogue at /dashboard/tickets.
 */
export default async function TicketsManagePage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/dashboard/tickets/manage");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B8A83]">
            Ticketing · campaigns
          </p>
          <h1 className="page-heading">Manage ticketing</h1>
          <p className="page-subtitle">
            Ticket classes, sales, promotions, and admission for your events.
          </p>
        </div>
        <Link
          href="/dashboard/tickets"
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          ← Template catalogue
        </Link>
      </div>
      <TicketingStudioClient />
    </div>
  );
}
