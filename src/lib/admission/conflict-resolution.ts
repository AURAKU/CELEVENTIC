/**
 * Status to restore when an organiser clears a disconnected-scanner review
 * without adding another arrival. The live count is the record. A full party
 * stays admitted. A partial party stays partial. An unused pass goes back to active.
 */
export function statusForClearedConflict(
  admittedCount: number,
  partySize: number
): "ADMITTED" | "PARTIALLY_ADMITTED" | "ACTIVE" {
  const admitted = Math.max(0, admittedCount);
  const allowance = Math.max(0, partySize);
  if (allowance > 0 && admitted >= allowance) return "ADMITTED";
  if (admitted > 0) return "PARTIALLY_ADMITTED";
  return "ACTIVE";
}
