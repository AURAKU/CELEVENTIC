import { TICKET_QR_PREVIEW_SENTINEL } from "./constants";
import { deepFreeze } from "./freeze";
import { TicketPublishingError } from "./errors";
import { personalize } from "./personalize";
import type { HolderRecord, PublishedTicketFace, TicketVariableMap } from "./types";

const SERVER_CREDENTIAL = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Preview and unsaved studio designs may only carry the design sentinel.
 * Caller-supplied admission secrets are rejected here and in personalize().
 */
export function assertPreviewCredential(value: string): void {
  if (value !== TICKET_QR_PREVIEW_SENTINEL) {
    throw new TicketPublishingError("QR credential must stay the design preview sentinel in this phase");
  }
}

/**
 * Draw-time variable map for an already issued ticket.
 * The credential is a server argument. It is not read from the holder record
 * or written onto the published design. personalize() still rejects a
 * caller-supplied secret before this overlay runs.
 */
export function renderIssuedCredential(
  published: PublishedTicketFace,
  holder: HolderRecord,
  serverCredential: string
): TicketVariableMap {
  const preview = personalize(published, holder);
  assertPreviewCredential(preview["{{qr_credential}}"]);
  if (typeof serverCredential !== "string") {
    throw new TicketPublishingError("Issued credential must be issued by the server");
  }
  const credential = serverCredential.trim();
  if (!SERVER_CREDENTIAL.test(credential) || credential.includes(TICKET_QR_PREVIEW_SENTINEL)) {
    throw new TicketPublishingError("Issued credential must be issued by the server");
  }
  let design = "";
  try {
    design = JSON.stringify(published);
  } catch {
    throw new TicketPublishingError("Published ticket face is required");
  }
  if (design.includes(credential)) {
    throw new TicketPublishingError("Issued credential must not be stored in the design");
  }
  const map: TicketVariableMap = {
    ...preview,
    "{{qr_credential}}": credential,
  };
  return deepFreeze(map);
}
