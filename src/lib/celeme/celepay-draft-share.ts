import type { CelePayIntentRecord } from "@/services/celepay/intent.service";

export const CELEPAY_DRAFT_SHARE_MARKER = "[CelePay draft]";

export function buildCelePayDraftShareBody(intent: CelePayIntentRecord): string {
  const kind = intent.namespace === "invoice" ? "invoice" : "payment request";
  const amount =
    intent.amountMinor == null
      ? "amount unset"
      : `${(intent.amountMinor / 100).toFixed(2)} ${intent.currency}`;
  return `${CELEPAY_DRAFT_SHARE_MARKER} ${kind} ${intent.id}. ${amount}. Status DRAFT. This message does not authorize a payment.`;
}

export function isCelePayDraftShareBody(body: string): boolean {
  return body.startsWith(CELEPAY_DRAFT_SHARE_MARKER);
}
