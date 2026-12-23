import { MemoryBookError } from "./contract";

/**
 * FuneralOS already marks a funeral with Event.eventType FUNERAL.
 * MemoryBook does not create a parallel event, profile, or invitation.
 */
export function assertFuneralEventType(eventType: string | null | undefined): void {
  if (eventType !== "FUNERAL") {
    throw new MemoryBookError("MemoryBook can only be created for a funeral event", {
      status: 422,
      code: "NOT_FUNERAL",
    });
  }
}
