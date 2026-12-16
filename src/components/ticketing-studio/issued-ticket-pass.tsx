"use client";

import { TicketGuestExperience } from "@/components/ticketing-studio/ticket-guest-experience";
import { ticketShareText } from "@/lib/tickets/delivery";
import type { TicketFormat } from "@/lib/ticketing-studio/model";
import type { TemplateBlock, TemplateCanvas as CanvasSpec } from "@/types/template-engine";

export type IssuedTicketPassProps = {
  serial: string;
  dataUrl?: string;
  admitted?: boolean;
  status?: string;
  holderName?: string;
  eventTitle?: string;
  startsAt?: string;
  venue?: string;
  ticketClass?: string;
  ticketName?: string;
  organizerName?: string;
  organizerPhone?: string | null;
  coverImageUrl?: string | null;
  orderId?: string;
  indexLabel?: string;
  /** Frozen published revision presentation (optional — legacy orders omit this). */
  design?: {
    revisionId: string;
    templateKind: string;
    format: TicketFormat;
    canvas: CanvasSpec;
    blocks: TemplateBlock[];
    collectionId?: string;
  } | null;
};

/** Guest-facing issued ticket pass — admission-first, same presentation shell as previews. */
export function IssuedTicketPass(props: IssuedTicketPassProps) {
  const title = props.eventTitle || props.ticketName || "Ticket";
  const starts = props.startsAt ? new Date(props.startsAt) : null;
  const dateLabel = starts
    ? starts.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
    : undefined;
  const timeLabel = starts
    ? starts.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : undefined;
  const design = props.design ?? null;

  return (
    <TicketGuestExperience
      mode="issued"
      title={title}
      description={props.indexLabel}
      format={design?.format ?? "portrait"}
      canvas={design?.canvas}
      blocks={design?.blocks}
      templateId={design?.templateKind ?? design?.revisionId}
      collectionId={design?.collectionId}
      qrImageUrl={props.dataUrl}
      serial={props.serial}
      orderStatus={props.status}
      admitted={props.admitted}
      startsAt={props.startsAt}
      coverImageUrl={props.coverImageUrl}
      demoCredential={false}
      context={{
        event_title: props.eventTitle,
        ticket_holder: props.holderName,
        venue: props.venue,
        event_date: dateLabel,
        event_time: timeLabel,
        ticket_class: props.ticketClass || props.ticketName,
      }}
      secondaryActions={
        <>
          {props.dataUrl ? (
            <a
              href={props.dataUrl}
              download={`${props.serial}.png`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0B8A83]"
            >
              Download ticket image
            </a>
          ) : null}
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0B8A83]"
            onClick={() => {
              const text = ticketShareText({
                eventTitle: props.eventTitle ?? "Ticket",
                serial: props.serial,
                holderName: props.holderName,
              });
              if (navigator.share) {
                void navigator.share({ title: props.eventTitle, text }).catch(() => undefined);
                return;
              }
              void navigator.clipboard?.writeText(text);
            }}
          >
            Share ticket
          </button>
          {props.organizerName ? (
            <p className="w-full text-xs text-slate-500">
              {props.organizerName}
              {props.organizerPhone ? ` · ${props.organizerPhone}` : ""}
              {props.orderId ? ` · Order ${props.orderId}` : ""}
              {design?.revisionId ? ` · Design ${design.revisionId.slice(0, 8)}` : ""}
            </p>
          ) : null}
        </>
      }
    />
  );
}
