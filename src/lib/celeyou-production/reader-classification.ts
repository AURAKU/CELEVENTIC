/**
 * Operator-facing wording for a reader's compatibility classification.
 *
 * Evidence ladder (each rung is established separately; USB descriptors establish only the first two):
 *   1. OS detection          - the operating system enumerates the USB device
 *   2. Transport available   - an interface we can open (HID / CCID / serial)
 *   3. Documented protocol   - a vendor specification or SDK is available to us
 *   4. NFC technology        - the RF technology / supported chips are confirmed
 *   5. Read                  - a card read has been demonstrated
 *   6. Write                 - an NDEF write has been demonstrated
 *   7. Physical readback     - the written card was read back and matched
 * Nothing above rung 2 may be inferred from a vendor/product id or a descriptor string.
 */
export const READER_EVIDENCE_LADDER = [
  "OS detection",
  "Transport availability",
  "Documented protocol / SDK",
  "NFC technology",
  "Read",
  "Write",
  "Physical readback",
] as const;

export function describeReaderStatus(status: string): { label: string; detail: string | null } {
  switch (status) {
    case "SDK_REQUIRED":
      return {
        label: "SDK_REQUIRED — NFC capabilities unverified",
        detail:
          "The operating system detects this device, but no documented protocol or manufacturer SDK is available to CeleYou. " +
          "RF technology, supported chips, read, write and physical readback are all unverified, so card operations are disabled. " +
          "This is not a permanent verdict: a documented protocol or SDK integration can change it.",
      };
    case "DRIVER_REQUIRED":
      return {
        label: "DRIVER_REQUIRED — NFC capabilities unverified",
        detail: "A driver or OS service is missing. Install it, then rescan; capabilities are unverified until then.",
      };
    case "READ_ONLY":
      return { label: "Read-Only Reader", detail: "Reads are possible; writing, formatting and locking are disabled." };
    case "UNSUPPORTED":
    case "INCOMPATIBLE":
      return { label: `Unsupported Reader (${status})`, detail: null };
    default:
      return { label: status, detail: null };
  }
}
