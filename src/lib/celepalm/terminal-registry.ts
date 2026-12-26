import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isCelePalmSimulatorAllowed } from "@/lib/celepalm/simulator-guard";

export type CelePalmTerminalCapability =
  | "ACCOUNT_VERIFY"
  | "EVENT_ADMISSION"
  | "PAYMENT_INTENT"
  | "PALM_CAPTURE_RGB";

export type CelePalmTerminalKind = "organizer" | "merchant" | "simulator" | "unknown";

export type CelePalmTerminalRecord = {
  id: string;
  label: string;
  kind: CelePalmTerminalKind;
  ownerUserId: string;
  merchantRef: string | null;
  organizerRef: string | null;
  eventRef: string | null;
  hardwareClass: string;
  firmwareVersion: string | null;
  capabilities: CelePalmTerminalCapability[];
  publicKeyRef: string;
  status: "PENDING" | "ACTIVE" | "REVOKED";
  lastSeenAt: string | null;
  createdAt: string;
  revokedAt: string | null;
  /** Simulator terminals are isolated from production policy paths. */
  simulator: boolean;
};

export interface CelePalmTerminalStore {
  read(): CelePalmTerminalRecord[];
  write(rows: readonly CelePalmTerminalRecord[]): void;
}

function defaultFile(): string {
  return path.join(process.cwd(), "data", "celepalm-terminals.json");
}

function sanitize(row: unknown): CelePalmTerminalRecord | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  const o = row as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.ownerUserId !== "string" || !o.ownerUserId) return null;
  const kind =
    o.kind === "organizer" || o.kind === "merchant" || o.kind === "simulator" || o.kind === "unknown"
      ? o.kind
      : "unknown";
  const caps = Array.isArray(o.capabilities)
    ? o.capabilities.filter(
        (c): c is CelePalmTerminalCapability =>
          c === "ACCOUNT_VERIFY" ||
          c === "EVENT_ADMISSION" ||
          c === "PAYMENT_INTENT" ||
          c === "PALM_CAPTURE_RGB"
      )
    : [];
  const status = o.status === "ACTIVE" || o.status === "REVOKED" || o.status === "PENDING" ? o.status : "PENDING";
  return {
    id: o.id,
    label: typeof o.label === "string" ? o.label.slice(0, 80) : "Terminal",
    kind,
    ownerUserId: o.ownerUserId,
    merchantRef: typeof o.merchantRef === "string" ? o.merchantRef : null,
    organizerRef: typeof o.organizerRef === "string" ? o.organizerRef : null,
    eventRef: typeof o.eventRef === "string" ? o.eventRef : null,
    hardwareClass: typeof o.hardwareClass === "string" ? o.hardwareClass.slice(0, 80) : "unspecified",
    firmwareVersion: typeof o.firmwareVersion === "string" ? o.firmwareVersion.slice(0, 40) : null,
    capabilities: caps,
    publicKeyRef: typeof o.publicKeyRef === "string" ? o.publicKeyRef : "",
    status,
    lastSeenAt: typeof o.lastSeenAt === "string" ? o.lastSeenAt : null,
    createdAt: typeof o.createdAt === "string" ? o.createdAt : new Date().toISOString(),
    revokedAt: typeof o.revokedAt === "string" ? o.revokedAt : o.revokedAt === null ? null : null,
    simulator: Boolean(o.simulator),
  };
}

let cached: CelePalmTerminalStore | null = null;

export function getCelePalmTerminalStore(): CelePalmTerminalStore {
  if (cached) return cached;
  const filePath = process.env.CELEPALM_TERMINALS_FILE || defaultFile();
  mkdirSync(path.dirname(filePath), { recursive: true });
  cached = {
    read() {
      try {
        const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
        if (!Array.isArray(parsed)) return [];
        return parsed.flatMap((row) => {
          const clean = sanitize(row);
          return clean ? [clean] : [];
        });
      } catch {
        return [];
      }
    },
    write(records) {
      const clean = records.map((row) => {
        const next = sanitize(row);
        if (!next) throw new Error("Invalid terminal row.");
        return next;
      });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
  return cached;
}

export function createMemoryTerminalStore(seed: readonly unknown[] = []): CelePalmTerminalStore {
  let records = seed.flatMap((row) => {
    const clean = sanitize(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((r) => ({ ...r, capabilities: [...r.capabilities] })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid terminal row.");
        return clean;
      });
    },
  };
}

export function hashTerminalSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}

export function issueTerminalSecret(): string {
  return randomBytes(24).toString("hex");
}

export function registerTerminal(input: {
  store: CelePalmTerminalStore;
  ownerUserId: string;
  label: string;
  kind: CelePalmTerminalKind;
  hardwareClass: string;
  capabilities: CelePalmTerminalCapability[];
  merchantRef?: string | null;
  organizerRef?: string | null;
  eventRef?: string | null;
  firmwareVersion?: string | null;
  simulator?: boolean;
}): { terminal: CelePalmTerminalRecord; oneTimeSecret: string } {
  const simulator = Boolean(input.simulator);
  if (simulator && !isCelePalmSimulatorAllowed(process.env)) {
    throw new Error("SIMULATOR_TERMINAL_REFUSED");
  }
  const oneTimeSecret = issueTerminalSecret();
  const now = new Date().toISOString();
  const terminal: CelePalmTerminalRecord = {
    id: `term-${randomUUID()}`,
    label: input.label.trim().slice(0, 80) || "CelePalm terminal",
    kind: input.kind,
    ownerUserId: input.ownerUserId,
    merchantRef: input.merchantRef ?? null,
    organizerRef: input.organizerRef ?? null,
    eventRef: input.eventRef ?? null,
    hardwareClass: input.hardwareClass.trim().slice(0, 80) || "unspecified",
    firmwareVersion: input.firmwareVersion?.slice(0, 40) ?? null,
    capabilities: [...new Set(input.capabilities)],
    publicKeyRef: hashTerminalSecret(oneTimeSecret),
    status: "ACTIVE",
    lastSeenAt: now,
    createdAt: now,
    revokedAt: null,
    simulator,
  };
  const others = input.store.read();
  input.store.write([...others, terminal]);
  return { terminal, oneTimeSecret };
}

export function authenticateTerminal(input: {
  store: CelePalmTerminalStore;
  terminalId: string;
  secret: string;
}): CelePalmTerminalRecord | null {
  const row = input.store.read().find((t) => t.id === input.terminalId);
  if (!row || row.status !== "ACTIVE") return null;
  if (row.publicKeyRef !== hashTerminalSecret(input.secret)) return null;
  const touched = { ...row, lastSeenAt: new Date().toISOString() };
  const others = input.store.read().filter((t) => t.id !== row.id);
  input.store.write([...others, touched]);
  return touched;
}

export function revokeTerminal(store: CelePalmTerminalStore, terminalId: string, ownerUserId: string) {
  const iso = new Date().toISOString();
  let found = false;
  const next = store.read().map((row) => {
    if (row.id !== terminalId || row.ownerUserId !== ownerUserId) return row;
    found = true;
    return { ...row, status: "REVOKED" as const, revokedAt: iso };
  });
  if (!found) throw new Error("Terminal not found");
  store.write(next);
}