import { MemoryBookExportError } from "./errors";

/**
 * Funeral-only guard owned by the export layer.
 *
 * src/server/memorybook did not exist and did not export an eligibility
 * function when this was written, so this check is a local duplicate.
 * It refuses every event type other than the prisma EventType value FUNERAL.
 * PUBLIC access is unrelated: a funeral book may still be public.
 */
export function assertFuneralEventEligible(eventType: string | null | undefined): void {
  if (eventType !== "FUNERAL") {
    throw new MemoryBookExportError(
      "NOT_FUNERAL",
      "MemoryBook is available for funeral events only.",
      403
    );
  }
}

export function isFuneralEventType(eventType: string | null | undefined): boolean {
  return eventType === "FUNERAL";
}
