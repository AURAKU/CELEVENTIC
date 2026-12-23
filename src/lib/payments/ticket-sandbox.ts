import crypto from "crypto";

/** Local ticket checkout. No card, mobile-money, or bank charge is opened. */
export const TICKET_SANDBOX_KIND = "ticket-sandbox";

export const TICKET_SANDBOX_COOKIE = "celeventic_ticket_sandbox";

const PRODUCTION_DATABASE_MARKERS = ["integration-test.db", "production.db", "prisma/dev.db"];

/**
 * Sandbox checkout is a server setting. A request parameter, cookie, header,
 * or query string is not an input to this decision.
 * It stays off unless this process is explicitly in sandbox mode and the
 * database is an isolated file under test, never a production or shared dev file.
 */
export function sandboxCheckoutRefusal(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): string | null {
  const paymentEnv = (env.CELEVENTIC_PAYMENT_ENV ?? "").trim().toLowerCase();
  if (paymentEnv !== "sandbox") {
    return "Sandbox ticket checkout is not enabled on this server.";
  }
  const database = env.DATABASE_URL ?? "";
  if (PRODUCTION_DATABASE_MARKERS.some((marker) => database.includes(marker))) {
    return "Sandbox ticket checkout cannot use a production database.";
  }
  if (database.startsWith("file:") || /\/tmp\/[^/]+\.db/.test(database)) return null;
  return "Sandbox ticket checkout requires an isolated test database.";
}

export function sandboxTicketCheckoutAllowed(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  return sandboxCheckoutRefusal(env) === null;
}

export function isTicketSandboxPayment(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  return (metadata as { kind?: unknown }).kind === TICKET_SANDBOX_KIND;
}

export function settlementTokenHash(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function settlementHashesMatch(storedHex: string, presentedHex: string): boolean {
  if (!storedHex || !presentedHex || storedHex.length !== presentedHex.length) return false;
  return crypto.timingSafeEqual(Buffer.from(storedHex), Buffer.from(presentedHex));
}

export function sandboxSessionValue(reference: string, token: string): string {
  return `${reference}.${token}`;
}

export function parseSandboxSession(value: string | null | undefined): { reference: string; token: string } | null {
  if (!value) return null;
  const dot = value.indexOf(".");
  if (dot <= 0 || dot >= value.length - 1) return null;
  const reference = value.slice(0, dot);
  const token = value.slice(dot + 1);
  if (!reference.startsWith("CEV-SBX-") || !/^[a-f0-9]{64}$/.test(token)) return null;
  return { reference, token };
}

export function readSandboxSessionCookie(cookieHeader: string | null): { reference: string; token: string } | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${TICKET_SANDBOX_COOKIE}=`)) continue;
    const raw = trimmed.slice(TICKET_SANDBOX_COOKIE.length + 1);
    try {
      return parseSandboxSession(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
  return null;
}

export function sandboxCheckoutPath(reference: string): string {
  return `/tickets/checkout/${encodeURIComponent(reference)}`;
}
