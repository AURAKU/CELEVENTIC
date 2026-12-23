import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { TicketStudioEditor } from "@/components/ticketing-studio/ticket-studio-editor";
import type { TicketFormat } from "@/lib/ticketing-studio/model";

export const dynamic = "force-dynamic";

export default async function TicketingStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; format?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect("/auth/login?callbackUrl=/dashboard/ticketing/studio");
  }

  const params = await searchParams;
  const format: TicketFormat | null =
    params.format === "portrait" || params.format === "landscape" || params.format === "compact"
      ? params.format
      : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 px-4 pt-3 text-xs font-semibold lg:px-6">
        <Link href="/dashboard/tickets" className="text-[#E8C27A]">
          ← Ticket catalogue
        </Link>
        <Link href="/dashboard/tickets/manage" className="text-slate-400">
          Manage campaigns
        </Link>
      </div>
      <TicketStudioEditor initialTemplateId={params.template ?? null} initialFormat={format} />
    </div>
  );
}
