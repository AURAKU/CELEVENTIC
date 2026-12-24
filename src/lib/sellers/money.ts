/** Convert a GHS decimal / string / number to integer minor units without float splits. */
export function ghsToMinorSafe(value: unknown): number {
  if (value == null) return 0;
  const asNumber = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(asNumber)) return 0;
  return Math.max(0, Math.round(asNumber * 100));
}
