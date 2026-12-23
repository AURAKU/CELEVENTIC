import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Temporary restricted authentication diagnostics.
 * Stores reason codes only. Disabled unless CELEVENTIC_AUTH_DIAG=1.
 * Auto-expires by TTL, max events, and optional CELEVENTIC_AUTH_DIAG_UNTIL.
 */

export const AUTH_DIAG_DEFAULT_PATH = "/tmp/celeventic-auth-diag.ndjson";
export const AUTH_DIAG_DEFAULT_MAX_EVENTS = 200;
export const AUTH_DIAG_DEFAULT_TTL_SECONDS = 24 * 60 * 60;

const ALLOWED_KEYS = new Set(["ts", "event", "reason", "identifierType", "method"]);

export type AuthDiagRecord = {
  ts: string;
  event: string;
  reason?: string;
  identifierType?: string;
  method?: string;
};

function envFlag(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function authDiagPath(): string {
  return envFlag("CELEVENTIC_AUTH_DIAG_PATH") || AUTH_DIAG_DEFAULT_PATH;
}

export function authDiagMaxEvents(): number {
  const raw = Number(envFlag("CELEVENTIC_AUTH_DIAG_MAX_EVENTS"));
  if (Number.isFinite(raw) && raw >= 10 && raw <= 1000) return Math.floor(raw);
  return AUTH_DIAG_DEFAULT_MAX_EVENTS;
}

export function authDiagTtlSeconds(): number {
  const raw = Number(envFlag("CELEVENTIC_AUTH_DIAG_TTL_SECONDS"));
  if (Number.isFinite(raw) && raw >= 60 && raw <= 7 * 24 * 60 * 60) return Math.floor(raw);
  return AUTH_DIAG_DEFAULT_TTL_SECONDS;
}

export function isAuthDiagEnabled(now = new Date()): boolean {
  if (envFlag("CELEVENTIC_AUTH_DIAG") !== "1") return false;
  const until = envFlag("CELEVENTIC_AUTH_DIAG_UNTIL");
  if (!until) return true;
  const untilMs = Date.parse(until);
  if (!Number.isFinite(untilMs)) return false;
  return now.getTime() <= untilMs;
}

export function sanitizeAuthDiagRecord(detail: Record<string, unknown>, event: string, now = new Date()): AuthDiagRecord {
  const record: AuthDiagRecord = {
    ts: now.toISOString(),
    event,
  };
  for (const [key, value] of Object.entries(detail)) {
    if (!ALLOWED_KEYS.has(key) || key === "ts" || key === "event") continue;
    if (typeof value === "string" && value.length > 0 && value.length <= 64) {
      (record as Record<string, string>)[key] = value;
    }
  }
  return record;
}

function parseRecords(raw: string): AuthDiagRecord[] {
  const out: AuthDiagRecord[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line) as AuthDiagRecord;
      if (parsed && typeof parsed.ts === "string" && typeof parsed.event === "string") {
        out.push(sanitizeAuthDiagRecord(parsed as unknown as Record<string, unknown>, parsed.event, new Date(parsed.ts)));
      }
    } catch {
      // Drop malformed lines rather than retaining unexpected payloads.
    }
  }
  return out;
}

export function pruneAuthDiagRecords(records: AuthDiagRecord[], now = new Date()): AuthDiagRecord[] {
  const cutoff = now.getTime() - authDiagTtlSeconds() * 1000;
  const kept = records.filter((record) => {
    const ts = Date.parse(record.ts);
    return Number.isFinite(ts) && ts >= cutoff;
  });
  const max = authDiagMaxEvents();
  return kept.length > max ? kept.slice(kept.length - max) : kept;
}

export function appendAuthDiagRecord(record: AuthDiagRecord, now = new Date()): void {
  if (!isAuthDiagEnabled(now)) return;
  const path = authDiagPath();
  mkdirSync(dirname(path), { recursive: true });
  const existing = existsSync(path) ? parseRecords(readFileSync(path, "utf8")) : [];
  const next = pruneAuthDiagRecords([...existing, record], now);
  writeFileSync(path, next.map((row) => JSON.stringify(row)).join("\n") + (next.length ? "\n" : ""), {
    encoding: "utf8",
    mode: 0o600,
  });
}

export function readAuthDiagRecords(now = new Date()): AuthDiagRecord[] {
  const path = authDiagPath();
  if (!existsSync(path)) return [];
  return pruneAuthDiagRecords(parseRecords(readFileSync(path, "utf8")), now);
}

export function disableAuthDiagStore(): void {
  const path = authDiagPath();
  if (!existsSync(path)) return;
  writeFileSync(path, "", { encoding: "utf8", mode: 0o600 });
}

/** Test helper: append without rewriting, then prune. */
export function appendAuthDiagRecordForTest(record: AuthDiagRecord): void {
  const path = authDiagPath();
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify(record)}\n`, { encoding: "utf8", mode: 0o600 });
}
