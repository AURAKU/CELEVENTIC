import crypto from "crypto";

/** Local ticket checkout. No card, mobile-money, or bank charge is opened. */
export const TICKET_SANDBOX_KIND = "ticket-sandbox";

export const TICKET_SANDBOX_COOKIE = "celeventic_ticket_sandbox";

export function sandboxTicketCheckoutAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.CELEVENTIC_PAYMENT_ENV ?? "").trim().toLowerCase() === "sandbox";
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
