import {
  appendAuthDiagRecord,
  isAuthDiagEnabled,
  sanitizeAuthDiagRecord,
} from "@/lib/auth/auth-diag-store";

const DEV = process.env.NODE_ENV === "development";

export type AuthLogEvent =
  | "login_attempt"
  | "login_success"
  | "login_failure"
  | "jwt_sync"
  | "jwt_invalidated"
  | "admin_verify"
  | "oauth_signin_blocked"
  | "startup_check";

export function authLog(
  event: AuthLogEvent,
  detail: Record<string, unknown> = {}
): void {
  const diag = isAuthDiagEnabled();
  if (!DEV && !diag) return;

  if (diag && !DEV) {
    const record = sanitizeAuthDiagRecord(detail, event);
    appendAuthDiagRecord(record);
    console.info("[auth]", JSON.stringify(record));
    return;
  }

  console.info("[auth]", JSON.stringify({ ts: new Date().toISOString(), event, ...detail }));
}
