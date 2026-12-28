"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { ticketSerial } from "@/lib/tickets/commercial-campaign";

interface TicketClassOption {
  id: string;
  name: string;
  offerClass: string;
}

interface EventOption {
  id: string;
  title: string;
  venue: string | null;
  classes: TicketClassOption[];
}

const buttonClass =
  "rounded-full border border-white/15 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200";

async function readBody(response: Response): Promise<{ success?: boolean; data?: Record<string, unknown>; error?: string }> {
  const text = await response.text();
  if (!text.trim()) return {};
  return JSON.parse(text) as { success?: boolean; data?: Record<string, unknown>; error?: string };
}

export function PublishingPanel({ draftId }: { draftId: string | null }) {
  const { t } = useLocale();
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventId, setEventId] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [revisionId, setRevisionId] = useState<string | null>(null);
  const [sequence, setSequence] = useState<number | null>(null);
  const [assignmentId, setAssignmentId] = useState<string | null>(null);
  const [issuedId, setIssuedId] = useState<string | null>(null);
  const [issuedSerial, setIssuedSerial] = useState<string | null>(null);
  const [status, setStatus] = useState(t("ticketing.studio_publish_ready"));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ticketing/studio/publishing/catalog", { cache: "no-store" })
      .then(async (response) => {
        const body = await readBody(response);
        if (!response.ok) throw new Error(body.error ?? t("ticketing.studio_load_events_failed"));
        const loaded = (body.data?.events ?? []) as EventOption[];
        if (!cancelled) setEvents(loaded);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : t("ticketing.studio_load_events_failed"));
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  const selectedEvent = events.find((event) => event.id === eventId) ?? null;

  async function publish() {
    if (!draftId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/ticketing/studio/revisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId }),
      });
      const body = await readBody(response);
      if (!response.ok || typeof body.data?.id !== "string") throw new Error(body.error ?? t("ticketing.studio_publish_failed"));
      setRevisionId(body.data.id);
      setSequence(typeof body.data.sequence === "number" ? body.data.sequence : null);
      setAssignmentId(null);
      setStatus(t("ticketing.studio_revision_published", { sequence: typeof body.data.sequence === "number" ? body.data.sequence : "" }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("ticketing.studio_publish_failed"));
    } finally {
      setBusy(false);
    }
  }

  async function assign() {
    if (!revisionId || !eventId || !ticketId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/ticketing/studio/revisions/${revisionId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, ticketId }),
      });
      const body = await readBody(response);
      if (!response.ok || typeof body.data?.id !== "string") throw new Error(body.error ?? t("ticketing.studio_assign_failed"));
      setAssignmentId(body.data.id);
      setStatus(t("ticketing.studio_revision_assigned"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("ticketing.studio_assign_failed"));
    } finally {
      setBusy(false);
    }
  }

  async function issue() {
    if (!assignmentId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/ticketing/studio/assignments/${assignmentId}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const body = await readBody(response);
      if (!response.ok || typeof body.data?.id !== "string") throw new Error(body.error ?? t("ticketing.studio_issue_failed"));
      setIssuedId(body.data.id);
      const credentialId = typeof body.data.qrCodeId === "string" ? body.data.qrCodeId : "";
      try {
        setIssuedSerial(credentialId ? ticketSerial(credentialId) : null);
      } catch {
        setIssuedSerial(null);
      }
      setStatus(t("ticketing.studio_holder_issued"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("ticketing.studio_issue_failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-3" data-publishing-panel="true">
      <h2 className="text-sm font-semibold">{t("ticketing.studio_publish")}</h2>
      <p className="mt-1 text-xs text-slate-400">{t("ticketing.studio_publish_help")}</p>
      <p className="mt-2 text-sm text-emerald-200" data-publishing-status="true" aria-live="polite">{status}</p>
      {error ? <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p> : null}
      <div className="mt-3 flex flex-col gap-2">
        <button type="button" className={buttonClass} disabled={!draftId || busy} onClick={() => void publish()}>{t("ticketing.studio_publish")}</button>
        <label className="text-sm text-slate-300">
          {t("ticketing.studio_event")}
          <select
            aria-label={t("ticketing.studio_assign_event")}
            className="mt-1 w-full min-h-11 rounded-lg border border-white/10 bg-slate-950 px-2 py-1"
            value={eventId}
            onChange={(event) => {
              setEventId(event.target.value);
              setTicketId("");
            }}
          >
            <option value="">{t("ticketing.studio_select_event")}</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>{event.title}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-300">
          {t("ticketing.studio_ticket_class")}
          <select
            aria-label={t("ticketing.studio_assign_class")}
            className="mt-1 w-full min-h-11 rounded-lg border border-white/10 bg-slate-950 px-2 py-1"
            value={ticketId}
            onChange={(event) => setTicketId(event.target.value)}
          >
            <option value="">{t("ticketing.studio_select_class")}</option>
            {(selectedEvent?.classes ?? []).map((ticketClass) => (
              <option key={ticketClass.id} value={ticketClass.id}>{ticketClass.name}</option>
            ))}
          </select>
        </label>
        <button type="button" className={buttonClass} disabled={!revisionId || !eventId || !ticketId || busy} onClick={() => void assign()}>{t("ticketing.studio_assign_revision")}</button>
        <button type="button" className={buttonClass} disabled={!assignmentId || busy} onClick={() => void issue()}>{t("ticketing.studio_issue_holder")}</button>
      </div>
      {revisionId ? <p className="mt-2 text-xs text-slate-400" data-revision-id={revisionId}>{t("ticketing.studio_revision_n", { sequence: sequence ?? "" })}</p> : null}
      {issuedId ? (
        <div className="mt-3">
          <img
            className="h-36 w-36 bg-white"
            data-ticket-qr="issued"
            alt={issuedSerial ? t("ticketing.studio_issued_qr_serial", { serial: issuedSerial }) : t("ticketing.studio_issued_qr")}
            src={`/api/ticketing/studio/issued/${issuedId}/qr`}
          />
          {issuedSerial ? (
            <p className="mt-2 font-mono text-sm text-slate-200" data-ticket-serial="issued">
              {t("ticketing.studio_ticket_serial", { serial: issuedSerial })}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-slate-400">{t("ticketing.studio_one_holder")}</p>
        </div>
      ) : null}
    </section>
  );
}
