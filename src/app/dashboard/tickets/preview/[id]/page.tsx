import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { findPremiumTemplate } from "@/lib/ticketing-studio/catalog";
import { TicketTemplatePreviewClient } from "@/components/ticketing-studio/ticket-template-preview-client";
import { dashboardPageCopy, dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return dashboardPageMetadata("ticketing.cat_title");
}

export default async function TicketTemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string }>;
}) {
  const session = await getSession();
  const { id } = await params;
  const { format } = await searchParams;
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=/dashboard/tickets/preview/${encodeURIComponent(id)}`);
  }

  const template = findPremiumTemplate(id);
  if (!template || template.publication !== "published") notFound();

  const initialFormat =
    format === "landscape" || format === "compact" || format === "portrait"
      ? format
      : template.formats[0] ?? "portrait";
  const catalogue = await dashboardPageCopy("dashboard.wrap_studio_catalogue");

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/dashboard/tickets" className="text-xs font-semibold text-[#0B8A83]">
            {catalogue}
          </Link>
          <h1 className="page-heading mt-1">{template.title}</h1>
          <p className="page-subtitle max-w-2xl">{template.description}</p>
        </div>
      </div>
      <TicketTemplatePreviewClient templateId={template.id} initialFormat={initialFormat} />
    </div>
  );
}
