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
