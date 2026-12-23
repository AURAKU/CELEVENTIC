const DEV = process.env.NODE_ENV === "development";
const AUTH_DIAG = process.env.CELEVENTIC_AUTH_DIAG === "1";

export type AuthLogEvent =
  | "login_attempt"
  | "login_success"
  | "login_failure"
  | "jwt_sync"
  | "jwt_invalidated"
  | "admin_verify"
  | "oauth_signin_blocked"
  | "startup_check";

const DIAG_SAFE_KEYS = new Set([
  "method",
  "identifierType",
  "reason",
  "userId",
  "role",
  "error",
]);

function sanitizeAuthDiagDetail(detail: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(detail)) {
    if (DIAG_SAFE_KEYS.has(key)) out[key] = value;
  }
  return out;
}

export function authLog(
  event: AuthLogEvent,
  detail: Record<string, unknown> = {}
): void {
  if (!DEV && !AUTH_DIAG) return;
  const payload = AUTH_DIAG && !DEV ? sanitizeAuthDiagDetail(detail) : detail;
  console.info("[auth]", JSON.stringify({ ts: new Date().toISOString(), event, ...payload }));
}
