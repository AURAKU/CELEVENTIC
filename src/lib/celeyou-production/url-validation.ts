import {
  celeYouNfcScanUrl,
  isCeleYouProductionGuestUrl,
  isReservedCeleYouShareToken,
} from "@/lib/digital-business-card/share-identity";
import { ProductionHubError } from "./errors";

export function assertApprovedProductionNfcUrl(url: string): string {
  const trimmed = url.trim();
  if (!isCeleYouProductionGuestUrl(trimmed)) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "NFC destination must be an approved HTTPS Celeventic guest URL."
    );
  }
  try {
    const parsed = new URL(trimmed);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (
      parsed.search ||
      parsed.hash ||
      parts[0] !== "n" ||
      parts.length !== 2 ||
      isReservedCeleYouShareToken(parts[1])
    ) {
      throw new ProductionHubError(
        "DESTINATION_INVALID",
        "Physical smart cards must encode a clean permanent /n/{publicToken} destination without query parameters."
      );
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof ProductionHubError) throw err;
    throw new ProductionHubError("DESTINATION_INVALID");
  }
}

export function buildApprovedPhysicalNfcUrl(publicToken: string, origin?: string): string {
  const clean = publicToken.trim();
  if (!clean || isReservedCeleYouShareToken(clean)) {
    throw new ProductionHubError("DESTINATION_INVALID", "Reserved or empty physical card token.");
  }
  const url = celeYouNfcScanUrl(clean, origin);
  assertApprovedProductionNfcUrl(url);
  return url;
}
