/**
 * Mocked ticket delivery. The provider outbox may carry the retrieval link.
 * The status log never stores the retrieval key or an admission token.
 */

export const TICKET_DELIVERY_CHANNELS = ["email", "sms", "whatsapp", "in_app", "retrieval_link"] as const;
export type TicketDeliveryChannel = (typeof TICKET_DELIVERY_CHANNELS)[number];

export const MAX_TICKET_DELIVERY_ATTEMPTS = 3;

export interface TicketDeliveryInput {
  orderId: string;
  eventTitle: string;
  holderName: string;
  channel: TicketDeliveryChannel;
  destination?: string;
  retrievalKey?: string;
  appOrigin: string;
}

export interface TicketDeliveryRecord {
  idempotencyKey: string;
  orderId: string;
  channel: TicketDeliveryChannel;
  status: "sent" | "failed";
  attempts: number;
  logText: string;
}

export interface CapturedTicketDelivery {
  idempotencyKey: string;
  channel: TicketDeliveryChannel;
  destination: string;
  body: string;
}

export interface TicketDeliveryStore {
  records: Map<string, TicketDeliveryRecord>;
  outbox: CapturedTicketDelivery[];
}

export function createTicketDeliveryStore(): TicketDeliveryStore {
  return { records: new Map(), outbox: [] };
}

export function ticketDeliveryKey(orderId: string, channel: TicketDeliveryChannel): string {
  return `${orderId}:${channel}`;
}

export function ticketRetrievalUrl(origin: string, orderId: string, retrievalKey?: string): string {
  const base = origin.replace(/\/$/, "");
  if (!retrievalKey) return `${base}/tickets/orders/${encodeURIComponent(orderId)}`;
  const url = new URL(`${base}/tickets/guest`);
  url.searchParams.set("order", orderId);
  url.searchParams.set("key", retrievalKey);
  return url.toString();
}

export function redactTicketDeliverySecrets(text: string, secrets: string[]): string {
  return secrets.filter(Boolean).reduce((current, secret) => current.split(secret).join("[redacted]"), text);
}

/** Share text names the ticket. It never carries a retrieval key or an admission token. */
export function ticketShareText(input: { eventTitle: string; serial: string; holderName?: string }): string {
  const who = input.holderName?.trim();
  return [
    who ? `${who} — ${input.eventTitle}` : input.eventTitle,
    `Ticket ${input.serial}`,
    "Show the admission QR at the gate.",
  ].join("\n");
}

export function ticketDeliveryBody(input: TicketDeliveryInput): string {
  const link = ticketRetrievalUrl(input.appOrigin, input.orderId, input.retrievalKey);
  return [
    `${input.holderName}, your tickets for ${input.eventTitle} are ready.`,
    `Order ${input.orderId}.`,
    `Open each ticket: ${link}`,
    "The serial on the ticket is not the admission code.",
  ].join("\n");
}

export function deliverTicketMessage(
  store: TicketDeliveryStore,
  input: TicketDeliveryInput,
  provider: (message: CapturedTicketDelivery) => "ok" | "fail" = () => "ok"
): { record: TicketDeliveryRecord; duplicate: boolean } {
  const idempotencyKey = ticketDeliveryKey(input.orderId, input.channel);
  const existing = store.records.get(idempotencyKey);
  if (existing?.status === "sent") {
    return { record: existing, duplicate: true };
  }
  if (existing && existing.attempts >= MAX_TICKET_DELIVERY_ATTEMPTS && existing.status === "failed") {
    return { record: existing, duplicate: false };
  }

  const body = ticketDeliveryBody({ ...input, retrievalKey: input.retrievalKey ?? "" });
  const message: CapturedTicketDelivery = {
    idempotencyKey,
    channel: input.channel,
    destination: input.destination?.trim() || input.channel,
    body,
  };
  const outcome = provider(message);
  const attempts = (existing?.attempts ?? 0) + 1;
  const record: TicketDeliveryRecord = {
    idempotencyKey,
    orderId: input.orderId,
    channel: input.channel,
    status: outcome === "ok" ? "sent" : "failed",
    attempts,
    logText: redactTicketDeliverySecrets(body, input.retrievalKey ? [input.retrievalKey] : []),
  };
  if (outcome === "ok") store.outbox.push(message);
  store.records.set(idempotencyKey, record);
  return { record, duplicate: false };
}

/** Allows another attempt after the retry cap, without clearing a successful send. */
export function recoverFailedTicketDelivery(store: TicketDeliveryStore, orderId: string, channel: TicketDeliveryChannel): boolean {
  const key = ticketDeliveryKey(orderId, channel);
  const existing = store.records.get(key);
  if (!existing || existing.status !== "failed") return false;
  store.records.set(key, { ...existing, attempts: 0 });
  return true;
}
