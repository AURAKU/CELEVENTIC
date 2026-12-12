import { MemoryBookError } from "@/server/memorybook/contract";
import { assertFuneralEventType } from "@/server/memorybook/eligibility";
import { MemoryBookExportError } from "./errors";

/**
 * Funeral-only gate. Delegates to the document module's `assertFuneralEventType`
 * and maps its NOT_FUNERAL error into the export error used by these routes.
 * PUBLIC access is unrelated: a funeral book may still be public.
 */
export function assertFuneralEventEligible(eventType: string | null | undefined): void {
  try {
    assertFuneralEventType(eventType);
  } catch (error) {
    if (error instanceof MemoryBookError && error.code === "NOT_FUNERAL") {
      throw new MemoryBookExportError("NOT_FUNERAL", "MemoryBook is available for funeral events only.", 403);
    }
    throw error;
  }
}

export function isFuneralEventType(eventType: string | null | undefined): boolean {
  return eventType === "FUNERAL";
}
