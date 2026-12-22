/**
 * Client-side read of POST /api/scan/resolve JSON.
 * Keeps only the stable outcome fields and ignores contract markers like api.
 */

export type ScanClientOutcome = "open" | "denied" | "refused";

export type ScanClientResult = {
  outcome: ScanClientOutcome;
  kind?: string;
  label?: string;
  message: string;
  href: string | null;
};

const FALLBACK_MESSAGE = "This code could not be checked. Nothing was opened.";

/** Same-origin app paths only. Protocol-relative and absolute URLs stay closed. */
export function safeAppHref(href: unknown): string | null {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//") ? href : null;
}

function asTrimmedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Map a resolve body to UI state. Unknown keys (including api) are ignored.
 * An "open" body without a safe app href becomes refused so nothing navigates.
 */
export function parseScanResolveResponse(body: unknown): ScanClientResult {
  const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const rawOutcome = data.outcome;
  const outcome: ScanClientOutcome =
    rawOutcome === "open" || rawOutcome === "denied" || rawOutcome === "refused"
      ? rawOutcome
      : "refused";
  const message = asTrimmedString(data.message) ?? FALLBACK_MESSAGE;
  const kind = asTrimmedString(data.kind);
  const label = asTrimmedString(data.label);

  if (outcome === "open") {
    const href = safeAppHref(data.href);
    if (!href) {
      return {
        outcome: "refused",
        kind: kind ?? "unknown",
        label: label ?? "Unknown code",
        message: FALLBACK_MESSAGE,
        href: null,
      };
    }
    return { outcome: "open", kind, label, message, href };
  }

  return {
    outcome,
    kind,
    label,
    message,
    href: null,
  };
}
