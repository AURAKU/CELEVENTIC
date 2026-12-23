import { notFound } from "next/navigation";
import Link from "next/link";
import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { findPremiumTemplate } from "@/lib/ticketing-studio/catalog";
import { TicketTemplatePreviewClient } from "@/components/ticketing-studio/ticket-template-preview-client";

export const dynamic = "force-dynamic";

/** Public preview — no login required. Sample QR is not an admission credential. */
export default async function PublicTicketTemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string }>;
}) {
  const { id } = await params;
  const { format } = await searchParams;
  const template = findPremiumTemplate(id);
  if (!template || template.publication !== "published") notFound();

  const initialFormat =
    format === "landscape" || format === "compact" || format === "portrait"
      ? format
      : template.formats[0] ?? "portrait";

  return (
    <>
      <HeaderShell />
      <main className="min-h-app-viewport bg-[#FAF8F4] py-10 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-4 px-4 sm:px-6">
          <div>
            <Link href="/tickets/catalogue" className="text-xs font-semibold text-[#0B8A83]">
              ← Ticket catalogue
            </Link>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F172A]">
              {template.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">{template.description}</p>
          </div>
          <TicketTemplatePreviewClient
            templateId={template.id}
            initialFormat={initialFormat}
            variant="public"
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
