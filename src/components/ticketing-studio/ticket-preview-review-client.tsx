"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TicketGuestExperience } from "@/components/ticketing-studio/ticket-guest-experience";
import { findPremiumTemplate, listCollections, listPremiumTemplates } from "@/lib/ticketing-studio/catalog";
import {
  COLLECTION_PRESENTATION_DEFAULTS,
  TICKET_PRESENTATION_STYLES,
  type TicketPresentationStyleId,
} from "@/lib/ticketing-studio/presentation-styles";
import { createTicketSnapshot, syntheticTicketContext, type TicketFormat } from "@/lib/ticketing-studio/model";

const SAMPLE = syntheticTicketContext();

/** Representative templates across collections for founder review (includes elite). */
const REVIEW_TEMPLATE_IDS = [
  "elite-ivory-salon",
  "elite-noir-crest",
  "live-neon-pulse",
  "arena-matchday",
  "cinema-premiere-marquee",
  "summit-keynote",
  "festival-lantern-mile",
  "gate-day-pass",
] as const;

export function TicketPreviewReviewClient() {
  const available = useMemo(
    () =>
      REVIEW_TEMPLATE_IDS.map((id) => findPremiumTemplate(id)).filter(
        (t): t is NonNullable<typeof t> => Boolean(t && t.publication === "published")
      ),
    []
  );
  const [templateId, setTemplateId] = useState(available[0]?.id ?? "elite-ivory-salon");
  const [format, setFormat] = useState<TicketFormat>("portrait");
  const [styleOverride, setStyleOverride] = useState<TicketPresentationStyleId | "">("");
  const [view, setView] = useState<"compare" | "public" | "studio" | "issued-fixture">("compare");

  const template = findPremiumTemplate(templateId) ?? available[0];
  const snapshot = useMemo(
    () => createTicketSnapshot(template?.id ?? templateId, format),
    [template?.id, templateId, format]
  );
  const defaultStyle =
    COLLECTION_PRESENTATION_DEFAULTS[template?.collectionId ?? "gate"] ?? "classic";

  if (!template) {
    return <p className="p-6 text-sm text-slate-600">No review templates available.</p>;
  }

  const experience = (
    <TicketGuestExperience
      mode={view === "issued-fixture" ? "fixture" : view === "studio" ? "studio-guest" : "template-demo"}
      title={template.title}
      description={template.description}
      collectionId={template.collectionId}
      templateId={template.id}
      styleOverride={styleOverride || undefined}
      format={format}
      formats={template.formats}
      canvas={snapshot.schema.canvas}
      blocks={snapshot.schema.blocks}
      context={SAMPLE}
      startsAt="2026-12-20T19:30:00.000Z"
      serial={
        view === "issued-fixture"
          ? "FIXTURE-ISSUED-NOT-VALID"
          : view === "studio"
            ? "STUDIO-GUEST-PREVIEW-NOT-VALID"
            : "DEMO-PREVIEW-NOT-VALID"
      }
      demoCredential
      onFormatChange={setFormat}
    />
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">
            Dev · Ticket preview review
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Ticket Preview & Guest Experience
          </h1>
          <p className="max-w-3xl text-sm text-slate-600">
            Working previews for founder evaluation. Demonstration credentials are never valid for
            admission. Do not apply one presentation style across all 70 templates without approval.
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href="/tickets/catalogue" className="font-semibold text-[#0B8A83]">
              Public catalogue
            </Link>
            <span className="text-slate-400">·</span>
            <Link
              href={`/tickets/catalogue/preview/${encodeURIComponent(template.id)}`}
              className="font-semibold text-[#0B8A83]"
            >
              Live public preview
            </Link>
            <span className="text-slate-400">·</span>
            <Link href="/admin/ticket-templates" className="font-semibold text-[#0B8A83]">
              Admin inventory
            </Link>
          </div>
        </header>

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-4">
          <label className="text-xs font-medium text-slate-600">
            Template
            <select
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-2 text-sm"
              value={template.id}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              {available.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.collectionId})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Presentation style
            <select
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-2 text-sm"
              value={styleOverride}
              onChange={(e) => setStyleOverride(e.target.value as TicketPresentationStyleId | "")}
            >
              <option value="">Collection default ({defaultStyle})</option>
              {Object.values(TICKET_PRESENTATION_STYLES).map((style) => (
                <option key={style.id} value={style.id}>
                  {style.label.en}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Review mode
            <select
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-2 text-sm"
              value={view}
              onChange={(e) => setView(e.target.value as typeof view)}
            >
              <option value="compare">Side-by-side compare</option>
              <option value="public">Public template preview</option>
              <option value="studio">Studio guest preview</option>
              <option value="issued-fixture">Issued fixture (isolated)</option>
            </select>
          </label>
          <div className="text-xs font-medium text-slate-600">
            Collections mapped
            <p className="mt-2 text-sm text-slate-800">
              {listCollections().length} · templates {listPremiumTemplates().filter((t) => t.publication === "published").length}
            </p>
          </div>
        </div>

        {view === "compare" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-3">
              <h2 className="mb-2 text-sm font-semibold">Proposed guest presentation</h2>
              {experience}
            </section>
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-3">
              <h2 className="mb-2 text-sm font-semibold">Catalogue thumbnail (same canvas)</h2>
              <div className="overflow-hidden rounded-xl bg-slate-950 p-2">
                {/* Reuse guest shell without sticky QR emphasis for comparison context */}
                <TicketGuestExperience
                  mode="template-demo"
                  title={template.title}
                  collectionId={template.collectionId}
                  templateId={template.id}
                  format={format}
                  formats={template.formats}
                  canvas={snapshot.schema.canvas}
                  blocks={snapshot.schema.blocks}
                  context={SAMPLE}
                  serial="COMPARE-THUMB-NOT-VALID"
                  demoCredential
                  onFormatChange={setFormat}
                />
              </div>
            </section>
          </div>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-3">{experience}</section>
        )}
      </div>
    </div>
  );
}
