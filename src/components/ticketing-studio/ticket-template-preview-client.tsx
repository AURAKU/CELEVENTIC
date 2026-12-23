"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { TicketGuestExperience } from "@/components/ticketing-studio/ticket-guest-experience";
import { findPremiumTemplate } from "@/lib/ticketing-studio/catalog";
import { createTicketSnapshot, syntheticTicketContext, type TicketFormat } from "@/lib/ticketing-studio/model";

const SAMPLE = syntheticTicketContext();

export function TicketTemplatePreviewClient({
  templateId,
  initialFormat,
  variant = "dashboard",
}: {
  templateId: string;
  initialFormat: TicketFormat;
  variant?: "dashboard" | "public";
}) {
  const { t } = useLocale();
  const template = findPremiumTemplate(templateId);
  const [format, setFormat] = useState<TicketFormat>(initialFormat);
  const isPublic = variant === "public";

  const supported = template?.formats ?? ["portrait", "landscape", "compact"];
  const snapshot = useMemo(() => createTicketSnapshot(templateId, format), [templateId, format]);

  const studioPath = `/dashboard/ticketing/studio?template=${encodeURIComponent(templateId)}&format=${encodeURIComponent(format)}`;
  const useHref = isPublic
    ? `/auth/login?callbackUrl=${encodeURIComponent(studioPath)}`
    : studioPath;
  const catalogueHref = isPublic ? "/tickets/catalogue" : "/dashboard/tickets";

  return (
    <TicketGuestExperience
      mode="template-demo"
      title={template?.title ?? templateId}
      description={template?.description}
      collectionId={template?.collectionId}
      templateId={templateId}
      format={format}
      formats={supported}
      canvas={snapshot.schema.canvas}
      blocks={snapshot.schema.blocks}
      context={SAMPLE}
      startsAt="2026-12-20T19:30:00.000Z"
      serial="DEMO-PREVIEW-NOT-VALID"
      demoCredential
      onFormatChange={setFormat}
      primaryAction={
        <Link
          href={useHref}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white hover:bg-[#0a7a74]"
        >
          {t("ticketing.cat_use") || "Use this template"}
        </Link>
      }
      secondaryActions={
        <>
          <Link
            href={catalogueHref}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
          >
            {t("ticketing.prev_return") || "Return to catalogue"}
          </Link>
          <Link
            href="/guide/tickets-organizer"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
          >
            {t("ticketing.cat_guide") || "Ticketing Guide"}
          </Link>
        </>
      }
    />
  );
}
