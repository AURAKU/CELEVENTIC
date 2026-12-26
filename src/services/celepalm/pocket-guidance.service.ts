import { getPalmManagementView } from "@/services/celepalm/palm-management.service";

export type CelePalmPocketTopic =
  | "setup"
  | "other_palm"
  | "replace"
  | "where_to_use"
  | "disable"
  | "fallback";

const LINK = "/dashboard/celeid/celepalm";

export async function celePalmPocketGuidance(
  userId: string,
  topic: CelePalmPocketTopic
): Promise<string> {
  await getPalmManagementView(userId).catch(() => null);

  switch (topic) {
    case "setup":
      return `Open CelePalm in CeleYou (${LINK}): activate the add-on, bind a card, accept consent, then enroll with step-up (password or CelePay PIN). CelePocket cannot enroll for you. Camera descriptors are low assurance and do not authorize payments.`;
    case "other_palm":
      return `You can enroll left and right palms separately in CeleYou (${LINK}). Set a primary palm there after both sides are enrolled. I only explain — I cannot capture biometrics.`;
    case "replace":
      return `To replace a palm, open CeleYou CelePalm (${LINK}), enter step-up, and run the enrollment wizard for that side again. A failed replace keeps the previous credential until a new capture succeeds.`;
    case "where_to_use":
      return `CelePalm may help confirm your account (low assurance) inside CeleYou. Public NFC and QR stay separate and never expose biometrics. Event admission and payments still need QR/NFC/PIN/passkey until validated hardware is approved.`;
    case "disable":
      return `Suspend or revoke CelePalm from ${LINK}. Revoke requires your password or PIN in the app — I cannot disable credentials from chat. Smart QR and NFC keep working.`;
    case "fallback":
      return `If palm is unavailable: use Smart QR (/c/…), NFC tap, CelePay PIN, or Security Centre passkey. Account recovery lives under /dashboard/security.`;
    default:
      return `CelePalm guidance is read-only here. Open ${LINK} for changes.`;
  }
}