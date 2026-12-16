"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  formatCountdown,
  lifecycleFromOrder,
  lifecycleHint,
  lifecycleLabel,
  type TicketLifecycleState,
} from "@/lib/ticketing-studio/guest-lifecycle";
import {
  presentationStyleForCollection,
  presentationStyleLabel,
  presentationStyleSummary,
  TICKET_PRESENTATION_STYLES,
  type TicketPresentationStyleId,
} from "@/lib/ticketing-studio/presentation-styles";
import { TicketExportActions } from "@/components/ticketing-studio/ticket-export-actions";
import { TICKET_FORMATS, type TicketFormat } from "@/lib/ticketing-studio/model";
import type { TemplateBlock, TemplateCanvas as CanvasSpec } from "@/types/template-engine";
import { cn } from "@/lib/utils";

export type GuestTicketContext = Record<string, string | undefined>;

export type TicketGuestExperienceProps = {
  mode: "template-demo" | "studio-guest" | "issued" | "fixture";
  title: string;
  description?: string;
  collectionId?: string;
  styleOverride?: TicketPresentationStyleId;
  format: TicketFormat;
  formats?: TicketFormat[];
  canvas?: CanvasSpec;
  blocks?: TemplateBlock[];
  context: GuestTicketContext;
  qrSrc?: string;
  qrImageUrl?: string | null;
  serial?: string;
  orderStatus?: string | null;
  admitted?: boolean;
  startsAt?: string | null;
  coverImageUrl?: string | null;
  demoCredential?: boolean;
  templateId?: string;
  onFormatChange?: (format: TicketFormat) => void;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  className?: string;
};

function toneClass(tone: string) {
  if (tone === "positive") return "bg-emerald-50 text-emerald-900 border-emerald-200";
  if (tone === "warning") return "bg-amber-50 text-amber-950 border-amber-200";
  if (tone === "danger") return "bg-rose-50 text-rose-900 border-rose-200";
  if (tone === "demo") return "bg-amber-50 text-amber-950 border-amber-300";
  return "bg-slate-50 text-slate-800 border-slate-200";
}

/**
 * Shared guest ticket presentation for public preview, Studio Preview as Guest,
 * issued tickets, and isolated fixtures. Same TemplateCanvas when design exists.
 * Admission QR strip is always available immediately (admission-first).
 */
export function TicketGuestExperience({
  mode,
  title,
  description,
  collectionId = "gate",
  styleOverride,
  format,
  formats,
  canvas,
  blocks,
  context,
  qrSrc = "/api/ticketing/studio/qr",
  qrImageUrl,
  serial,
  orderStatus,
  admitted,
  startsAt,
  coverImageUrl,
  demoCredential = mode === "template-demo" || mode === "studio-guest" || mode === "fixture",
  templateId,
  onFormatChange,
  primaryAction,
  secondaryActions,
  className,
}: TicketGuestExperienceProps) {
  const artworkDomId = `ticket-artwork-export-${(templateId || title).replace(/[^a-zA-Z0-9_-]+/g, "-")}`;
  const { locale, t } = useLocale();
  const resolvedStyle = styleOverride
    ? TICKET_PRESENTATION_STYLES[styleOverride]
    : presentationStyleForCollection(collectionId);

  const lifecycle = lifecycleFromOrder({
    orderStatus,
    admitted,
    startsAt,
    demo: demoCredential,
  });
  const countdown = formatCountdown(startsAt);
  const supported = formats?.length ? formats : ([format] as TicketFormat[]);
  const hasDesign = Boolean(canvas && blocks && blocks.length);

  const [revealPhase, setRevealPhase] = useState<"playing" | "done">("playing");
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [side, setSide] = useState<"front" | "info">("front");
  const [replayKey, setReplayKey] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [admissionPinned, setAdmissionPinned] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || resolvedStyle.reveal === "clean") {
      setRevealPhase("done");
      return;
    }
    setRevealPhase("playing");
    const ms =
      resolvedStyle.reveal === "cinematic" ? 1400 : resolvedStyle.reveal === "elegant" ? 1100 : 700;
    const id = window.setTimeout(() => setRevealPhase("done"), ms);
    return () => window.clearTimeout(id);
  }, [replayKey, prefersReducedMotion, resolvedStyle.reveal]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const scale = useMemo(() => {
    const base = format === "portrait" ? 0.26 : format === "landscape" ? 0.2 : 0.3;
    return base * zoom * (fullscreen ? 1.25 : 1);
  }, [format, zoom, fullscreen]);

  const qrDisplay = qrImageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={qrImageUrl}
      alt={
        demoCredential
          ? t("ticketing.guest_qr_demo_alt") || "Demonstration QR — not valid for admission"
          : t("ticketing.guest_qr_alt") || "Admission QR"
      }
      width={168}
      height={168}
      className="h-[168px] w-[168px] rounded-lg bg-white p-2"
      data-ticket-qr={demoCredential ? "demo" : "admission"}
    />
  ) : (
    <div
      className="flex h-[168px] w-[168px] items-center justify-center rounded-lg bg-white p-2"
      data-ticket-qr={demoCredential ? "demo" : "studio-preview"}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${qrSrc}?v=${encodeURIComponent(String(context.qr_credential ?? "demo"))}`}
        alt={
          demoCredential
            ? t("ticketing.guest_qr_demo_alt") || "Demonstration QR — not valid for admission"
            : t("ticketing.guest_qr_alt") || "Admission QR"
        }
        width={152}
        height={152}
        className="h-[152px] w-[152px]"
      />
    </div>
  );

  return (
    <div
      className={cn("space-y-3", className)}
      data-ticket-guest-experience={mode}
      data-presentation-style={resolvedStyle.id}
      data-lifecycle={lifecycle.state as TicketLifecycleState}
    >
      {demoCredential ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {t("ticketing.prev_sample_notice") ||
            "Sample preview only. Event, holder, seat, and QR data are placeholders — not valid admission credentials."}
        </p>
      ) : null}

      <section
        className={cn(
          "rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950",
          admissionPinned && "sticky top-2 z-20"
        )}
        aria-label={t("ticketing.guest_admission") || "Admission credential"}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B8A83]">
              {t("ticketing.guest_admission") || "Admission"}
            </p>
            <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
            <p
              className={cn(
                "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                toneClass(lifecycle.tone)
              )}
            >
              {lifecycleLabel(lifecycle, locale)}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {lifecycleHint(lifecycle, locale)}
            </p>
            {countdown && resolvedStyle.emphasize.includes("countdown") ? (
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t("ticketing.guest_countdown") || "Starts in"} {countdown}
              </p>
            ) : null}
            {serial ? (
              <p className="font-mono text-xs text-slate-500" data-testid="ticket-serial">
                {serial}
              </p>
            ) : null}
          </div>
          <div className="mx-auto flex flex-col items-center gap-2">{qrDisplay}</div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-11 rounded-full border border-slate-200 px-3 text-sm dark:border-slate-700"
            onClick={() => setAdmissionPinned((v) => !v)}
          >
            {admissionPinned
              ? t("ticketing.guest_unpin_qr") || "Unpin QR"
              : t("ticketing.guest_pin_qr") || "Pin QR"}
          </button>
          <a
            href="#ticket-artwork"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-3 text-sm dark:border-slate-700"
          >
            {t("ticketing.guest_view_design") || "View ticket design"}
          </a>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {supported.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={format === item}
            disabled={!onFormatChange}
            className={cn(
              "min-h-11 rounded-full border px-3 text-sm capitalize disabled:opacity-60",
              format === item
                ? "border-[#0B8A83] bg-[#0B8A83] text-white"
                : "border-slate-200 dark:border-slate-700"
            )}
            onClick={() => onFormatChange?.(item)}
          >
            {TICKET_FORMATS[item].label}
          </button>
        ))}
        <button
          type="button"
          className="min-h-11 rounded-full border border-slate-200 px-3 text-sm dark:border-slate-700"
          onClick={() => setSide((s) => (s === "front" ? "info" : "front"))}
        >
          {side === "front"
            ? t("ticketing.guest_event_info") || "Event info"
            : t("ticketing.guest_ticket_front") || "Ticket front"}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-slate-200 px-3 text-sm dark:border-slate-700"
          onClick={() => setZoom((z) => (z >= 1.4 ? 1 : Math.round((z + 0.2) * 10) / 10))}
        >
          {t("ticketing.prev_zoom") || "Zoom"} {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-slate-200 px-3 text-sm dark:border-slate-700"
          onClick={() => setFullscreen((v) => !v)}
        >
          {fullscreen
            ? t("ticketing.prev_exit_fullscreen") || "Exit fullscreen"
            : t("ticketing.prev_fullscreen") || "Fullscreen"}
        </button>
        {!prefersReducedMotion ? (
          <button
            type="button"
            className="min-h-11 rounded-full border border-slate-200 px-3 text-sm dark:border-slate-700"
            onClick={() => setReplayKey((k) => k + 1)}
          >
            {t("ticketing.guest_replay") || "Replay presentation"}
          </button>
        ) : null}
      </div>

      <p className="text-xs text-slate-500">
        {presentationStyleLabel(resolvedStyle, locale)} —{" "}
        {presentationStyleSummary(resolvedStyle, locale)}
      </p>

      {side === "info" ? (
        <dl className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2">
          <Info label={t("ticketing.guest_event") || "Event"} value={context.event_title || title} />
          <Info
            label={t("ticketing.guest_holder") || "Ticket holder"}
            value={context.ticket_holder}
          />
          <Info
            label={t("ticketing.guest_when") || "Date & time"}
            value={[context.event_date, context.event_time].filter(Boolean).join(" · ")}
          />
          <Info label={t("ticketing.guest_venue") || "Venue"} value={context.venue} />
          <Info label={t("ticketing.guest_class") || "Ticket class"} value={context.ticket_class} />
          <Info label={t("ticketing.guest_gate") || "Gate"} value={context.entry_gate} />
          <Info
            label={t("ticketing.guest_seat") || "Section / row / seat"}
            value={[context.section, context.row, context.seat].filter(Boolean).join(" · ")}
          />
          {description ? (
            <Info label={t("ticketing.guest_notes") || "Notes"} value={description} />
          ) : null}
        </dl>
      ) : (
        <div
          id="ticket-artwork"
          className={cn(
            "relative overflow-hidden rounded-2xl bg-slate-950 p-4",
            fullscreen && "fixed inset-0 z-50 flex items-center justify-center p-6"
          )}
        >
          {fullscreen ? (
            <button
              type="button"
              data-ticket-action="exit-fullscreen"
              className="absolute right-4 top-4 z-[60] min-h-11 rounded-full bg-white px-4 text-sm font-semibold text-slate-950 shadow-lg"
              onClick={() => setFullscreen(false)}
            >
              {t("ticketing.prev_exit_fullscreen") || "Exit fullscreen"}
            </button>
          ) : null}

          {coverImageUrl && !hasDesign ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverImageUrl} alt="" className="mb-3 max-h-48 w-full rounded-xl object-cover" />
          ) : null}

          <div
            id={artworkDomId}
            key={replayKey}
            data-ticket-artwork-export=""
            data-reveal-phase={revealPhase}
            className={cn(
              "origin-top transition-all duration-700 ease-out",
              // Prefer transform-only reveal so export crops never capture opacity-0 frames.
              revealPhase === "playing" &&
                !prefersReducedMotion &&
                "translate-y-3 scale-[1.02]",
              revealPhase === "done" && "translate-y-0 scale-100"
            )}
          >
            {hasDesign ? (
              <TemplateCanvas
                canvas={canvas!}
                blocks={blocks!}
                context={context}
                scale={scale}
                interactive={false}
                qrSrc={qrSrc}
                emptyImageLabel={t("ticketing.prev_artwork") || "Artwork"}
                emptyLogoLabel={t("ticketing.prev_sponsor") || "Sponsor"}
              />
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">
                {t("ticketing.guest_no_design") ||
                  "Designed ticket artwork is not linked to this issued order yet. Admission uses the QR above."}
              </div>
            )}
          </div>
        </div>
      )}

      {hasDesign && templateId ? (
        <TicketExportActions
          targetId={artworkDomId}
          templateId={templateId}
          title={title}
          format={format}
          serial={serial}
          demo={demoCredential}
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        {primaryAction}
        {secondaryActions}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-slate-800 dark:text-slate-100">{value}</dd>
    </div>
  );
}
