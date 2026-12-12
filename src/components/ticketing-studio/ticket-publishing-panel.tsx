"use client";

import { useEffect, useState } from "react";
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
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventId, setEventId] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [revisionId, setRevisionId] = useState<string | null>(null);
  const [sequence, setSequence] = useState<number | null>(null);
  const [assignmentId, setAssignmentId] = useState<string | null>(null);
  const [issuedId, setIssuedId] = useState<string | null>(null);
  const [issuedSerial, setIssuedSerial] = useState<string | null>(null);
  const [status, setStatus] = useState("Save a design, then publish a revision.");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ticketing/studio/publishing/catalog", { cache: "no-store" })
      .then(async (response) => {
        const body = await readBody(response);
        if (!response.ok) throw new Error(body.error ?? "Could not load events");
        const loaded = (body.data?.events ?? []) as EventOption[];
        if (!cancelled) setEvents(loaded);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load events");
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
      if (!response.ok || typeof body.data?.id !== "string") throw new Error(body.error ?? "Could not publish");
      setRevisionId(body.data.id);
      setSequence(typeof body.data.sequence === "number" ? body.data.sequence : null);
      setAssignmentId(null);
      setStatus(`Revision ${typeof body.data.sequence === "number" ? body.data.sequence : ""} published`.trim());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish");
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
      if (!response.ok || typeof body.data?.id !== "string") throw new Error(body.error ?? "Could not assign");
      setAssignmentId(body.data.id);
      setStatus("Revision assigned");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not assign");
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
      if (!response.ok || typeof body.data?.id !== "string") throw new Error(body.error ?? "Could not issue");
      setIssuedId(body.data.id);
      const credentialId = typeof body.data.qrCodeId === "string" ? body.data.qrCodeId : "";
      try {
        setIssuedSerial(credentialId ? ticketSerial(credentialId) : null);
      } catch {
        setIssuedSerial(null);
      }
      setStatus("Holder ticket issued");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not issue");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-3" data-publishing-panel="true">
      <h2 className="text-sm font-semibold">Publish revision</h2>
      <p className="mt-1 text-xs text-slate-400">Publishing freezes this saved design. It does not put the ticket on the sales page.</p>
      <p className="mt-2 text-sm text-emerald-200" data-publishing-status="true" aria-live="polite">{status}</p>
      {error ? <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p> : null}
      <div className="mt-3 flex flex-col gap-2">
        <button type="button" className={buttonClass} disabled={!draftId || busy} onClick={() => void publish()}>Publish revision</button>
        <label className="text-sm text-slate-300">
          Event
          <select
            aria-label="Assign event"
            className="mt-1 w-full min-h-11 rounded-lg border border-white/10 bg-slate-950 px-2 py-1"
            value={eventId}
            onChange={(event) => {
              setEventId(event.target.value);
              setTicketId("");
            }}
          >
            <option value="">Select an event</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>{event.title}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-300">
          Ticket class
          <select
            aria-label="Assign ticket class"
            className="mt-1 w-full min-h-11 rounded-lg border border-white/10 bg-slate-950 px-2 py-1"
            value={ticketId}
            onChange={(event) => setTicketId(event.target.value)}
          >
            <option value="">Select a ticket class</option>
            {(selectedEvent?.classes ?? []).map((ticketClass) => (
              <option key={ticketClass.id} value={ticketClass.id}>{ticketClass.name}</option>
            ))}
          </select>
        </label>
        <button type="button" className={buttonClass} disabled={!revisionId || !eventId || !ticketId || busy} onClick={() => void assign()}>Assign revision</button>
        <button type="button" className={buttonClass} disabled={!assignmentId || busy} onClick={() => void issue()}>Issue holder ticket</button>
      </div>
      {revisionId ? <p className="mt-2 text-xs text-slate-400" data-revision-id={revisionId}>Revision {sequence ?? ""}</p> : null}
      {issuedId ? (
        <div className="mt-3">
          <img
            className="h-36 w-36 bg-white"
            data-ticket-qr="issued"
            alt={issuedSerial ? `Issued holder ticket ${issuedSerial}` : "Issued holder ticket QR"}
            src={`/api/ticketing/studio/issued/${issuedId}/qr`}
          />
          {issuedSerial ? (
            <p className="mt-2 font-mono text-sm text-slate-200" data-ticket-serial="issued">
              Ticket {issuedSerial}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-slate-400">One holder. The class code was not changed.</p>
        </div>
      ) : null}
    </section>
  );
}
