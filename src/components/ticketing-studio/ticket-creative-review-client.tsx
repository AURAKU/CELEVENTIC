"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TicketGuestExperience } from "@/components/ticketing-studio/ticket-guest-experience";
import { classFamilyFor } from "@/lib/ticketing-studio/class-families";
import { creativeDnaFor, listCreativeDna } from "@/lib/ticketing-studio/creative-dna";
import { findPremiumTemplate } from "@/lib/ticketing-studio/catalog";
import {
  COLLECTION_PRESENTATION_DEFAULTS,
  TICKET_PRESENTATION_STYLES,
  type TicketPresentationStyleId,
} from "@/lib/ticketing-studio/presentation-styles";
import { createTicketSnapshot, syntheticTicketContext, type TicketFormat } from "@/lib/ticketing-studio/model";
import { cn } from "@/lib/utils";

const SAMPLE = syntheticTicketContext();
const FLAGSHIP_IDS = listCreativeDna().map((item) => item.templateId);

export function TicketCreativeReviewClient() {
  const available = useMemo(
    () => FLAGSHIP_IDS.map((id) => findPremiumTemplate(id)).filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [],
  );
  const [templateId, setTemplateId] = useState(available[0]?.id ?? FLAGSHIP_IDS[0]);
  const [format, setFormat] = useState<TicketFormat>("portrait");
  const [styleOverride, setStyleOverride] = useState<TicketPresentationStyleId | "">("");
  const [view, setView] = useState<"preview" | "guest" | "classes" | "dna">("preview");

  const template = findPremiumTemplate(templateId) ?? available[0];
  const dna = template ? creativeDnaFor(template.id) : null;
  const family = template ? classFamilyFor(template.id) : null;
  const snapshot = useMemo(
    () => createTicketSnapshot(template?.id ?? templateId, format),
    [template?.id, templateId, format],
  );
  const defaultStyle = COLLECTION_PRESENTATION_DEFAULTS[template?.collectionId ?? "atelier"] ?? "cinematic";

  if (!template) {
    return <p className="p-6 text-sm text-slate-600">No Atelier flagships registered.</p>;
  }

  const experience = (
    <TicketGuestExperience
      mode={view === "guest" ? "studio-guest" : "template-demo"}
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
      serial={view === "guest" ? "ATELIER-GUEST-PREVIEW-NOT-VALID" : "ATELIER-DEMO-PREVIEW-NOT-VALID"}
      demoCredential
      onFormatChange={setFormat}
    />
  );

  return (
    <div className="min-h-screen bg-[#F4F1EA] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">
            Admin · Creative review · Pending founder approval
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight">Atelier Flagship Review</h1>
          <p className="max-w-3xl text-sm text-slate-600">
            Twelve original digital ticket designs for creative evaluation. Catalogue thumbnails and
            previews render the same editable TemplateCanvas compositions. Demonstration credentials
            are never valid for admission. Do not claim founder approval from this board.
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href="/tickets/catalogue?collectionId=atelier" className="font-semibold text-[#0B8A83]">
              Atelier catalogue
            </Link>
            <span className="text-slate-400">·</span>
            <Link
              href={`/tickets/catalogue/preview/${encodeURIComponent(template.id)}`}
              className="font-semibold text-[#0B8A83]"
            >
              Public preview
            </Link>
            <span className="text-slate-400">·</span>
            <Link
              href={`/dashboard/ticketing/studio?template=${encodeURIComponent(template.id)}`}
              className="font-semibold text-[#0B8A83]"
            >
              Open Studio
            </Link>
            <span className="text-slate-400">·</span>
            <Link href="/admin/ticket-templates" className="font-semibold text-slate-600">
              Template inventory
            </Link>
          </div>
        </header>

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:grid-cols-[240px_1fr]">
          <aside className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Flagships</p>
            <div className="max-h-[70vh] space-y-1 overflow-y-auto pr-1">
              {available.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTemplateId(item.id)}
                  className={cn(
                    "w-full rounded-xl px-3 py-2 text-left text-sm",
                    item.id === template.id ? "bg-[#0B8A83] text-white" : "bg-slate-50 text-slate-800 hover:bg-slate-100",
                  )}
                >
                  <span className="block font-semibold">{item.title}</span>
                  <span className={cn("block text-[11px]", item.id === template.id ? "text-teal-50" : "text-slate-500")}>
                    {item.category}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(["preview", "guest", "classes", "dna"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={cn(
                    "min-h-10 rounded-full px-4 text-sm font-semibold capitalize",
                    view === mode ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700",
                  )}
                >
                  {mode === "dna" ? "Creative DNA" : mode === "classes" ? "Class family" : mode}
                </button>
              ))}
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as TicketFormat)}
                className="min-h-10 rounded-full border border-slate-200 bg-white px-3 text-sm"
              >
                {template.formats.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <select
                value={styleOverride}
                onChange={(e) => setStyleOverride(e.target.value as TicketPresentationStyleId | "")}
                className="min-h-10 rounded-full border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Style · {TICKET_PRESENTATION_STYLES[defaultStyle].label.en}</option>
                {Object.values(TICKET_PRESENTATION_STYLES).map((style) => (
                  <option key={style.id} value={style.id}>
                    {style.label.en}
                  </option>
                ))}
              </select>
            </div>

            {view === "dna" && dna ? (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#FAF8F4] p-4 text-sm">
                <p>
                  <span className="font-semibold">Concept:</span> {dna.artisticConcept}
                </p>
                <p>
                  <span className="font-semibold">Composition:</span> {dna.composition}
                </p>
                <p>
                  <span className="font-semibold">Typography:</span> {dna.typographySystem}
                </p>
                <p>
                  <span className="font-semibold">Palette:</span> {dna.colorPalette.join(" · ")}
                </p>
                <p>
                  <span className="font-semibold">Hierarchy:</span> {dna.informationHierarchy.join(" → ")}
                </p>
                <p>
                  <span className="font-semibold">Licensing:</span> {dna.assetLicensing}
                </p>
                <p>
                  <span className="font-semibold">Review:</span> {dna.reviewStatus} · target {dna.qualityTarget}/100
                </p>
                <p>
                  <span className="font-semibold">Inspiration:</span> {dna.inspirationSources.join("; ")}
                </p>
              </div>
            ) : null}

            {view === "classes" && family ? (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-sm text-slate-600">{family.description}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {family.variations.map((variation) => (
                    <div key={variation.key} className="rounded-xl border border-slate-200 p-3 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-4 w-4 rounded-full" style={{ background: variation.accent }} />
                        <span className="font-semibold">{variation.label}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{variation.materialNote}</p>
                      {variation.markOverride ? (
                        <p className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">{variation.markOverride}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-slate-500">
                  Class labels and prices always come from campaign configuration — these are visual treatments only.
                </p>
              </div>
            ) : null}

            {(view === "preview" || view === "guest") && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 sm:p-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-800">
                  Creative review — ticket artwork must dominate · founder approval required
                </p>
                {experience}
              </div>
            )}

            <div className="rounded-2xl border border-dashed border-slate-300 bg-[#FAF8F4] p-4 text-sm text-slate-700">
              <p className="font-semibold">Side-by-side evidence requirement</p>
              <p className="mt-1">
                For each flagship, capture: visual inspiration · proposed ticket · catalogue thumbnail · working
                preview · Studio path · guest ticket · PDF/PNG exports. Packaged under{" "}
                <code className="text-xs">artifacts/ticketing-creative/pack/comparisons/</code>. Passing tests or QR
                checks do not constitute creative acceptance.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
