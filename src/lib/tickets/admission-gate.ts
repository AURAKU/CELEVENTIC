/**
 * A ticket.credential log is an individual pass when it names an order
 * or was issued by Ticket Design Studio. The studio flag carries no token.
 */
export function credentialLogKind(details: unknown): "order" | "design-studio" | "none" {
  if (!details || typeof details !== "object" || Array.isArray(details)) return "none";
  const row = details as { orderId?: unknown; designStudio?: unknown };
  if (typeof row.orderId === "string" && row.orderId.length > 0) return "order";
  if (row.designStudio === true) return "design-studio";
  return "none";
}

/**
 * A shared class or sales code is not an admission credential.
 * An issued credential is identified by its own ticket.credential record.
 * A ticket with no orders can still be a single studio pass.
 */
export function sharedClassTokenBlocksAdmission(input: {
  hasCredential: boolean;
  orderCount: number;
}): boolean {
  if (input.hasCredential) return false;
  if (!Number.isInteger(input.orderCount) || input.orderCount < 0) return true;
  return input.orderCount > 0;
}
