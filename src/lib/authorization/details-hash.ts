import { createHash } from "node:crypto";

export type TransactionAuthorizationDetails = {
  payerUserId: string;
  recipientUserId: string;
  amountMinor: string;
  currency: string;
  feeMinor: string;
  paymentSource: string;
  action: string;
  purpose: string;
};

export function hashTransactionAuthorizationDetails(details: TransactionAuthorizationDetails): string {
  const canonical = [
    details.payerUserId.trim(),
    details.recipientUserId.trim(),
    details.amountMinor.trim(),
    details.currency.trim().toUpperCase(),
    details.feeMinor.trim(),
    details.paymentSource.trim(),
    details.action.trim(),
    details.purpose.trim(),
  ].join("|");
  return createHash("sha256").update(`cele-authz:${canonical}`).digest("hex");
}
