import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export type CelePalmSide = "LEFT" | "RIGHT";

export type CelePalmAuthorizationPermissions = {
  /** Account identity confirmation only — not public profile share. */
  accountVerification: boolean;
  /** Event admission intent (terminal must still use ticket/QR entitlement). */
  eventAdmission: boolean;
  /** Always stored false; server refuses payment-grade authorization. */
  paymentAuthorization: false;
};

export type CelePalmPalmRoleRecord = {
  userId: string;
  primarySide: CelePalmSide | null;
  alternativeSide: CelePalmSide | null;
  disabledSides: { left: boolean; right: boolean };
  permissions: CelePalmAuthorizationPermissions;
  updatedAt: string;
};

export interface CelePalmPalmRoleStore {
  read(): CelePalmPalmRoleRecord[];
  write(rows: readonly CelePalmPalmRoleRecord[]): void;
}

function defaultPermissions(): CelePalmAuthorizationPermissions {
  return {
    accountVerification: true,
    eventAdmission: false,
    paymentAuthorization: false,
  };
}

function sanitize(row: unknown): CelePalmPalmRoleRecord | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  const o = row as Record<string, unknown>;
  if (typeof o.userId !== "string" || !o.userId || o.userId.length > 128) return null;
  const primarySide = o.primarySide === "LEFT" || o.primarySide === "RIGHT" ? o.primarySide : null;
  const alternativeSide =
    o.alternativeSide === "LEFT" || o.alternativeSide === "RIGHT" ? o.alternativeSide : null;
  const disabled = o.disabledSides;
  const left =
    disabled && typeof disabled === "object" && !Array.isArray(disabled)
      ? Boolean((disabled as Record<string, unknown>).left)
      : false;
  const right =
    disabled && typeof disabled === "object" && !Array.isArray(disabled)
      ? Boolean((disabled as Record<string, unknown>).right)
      : false;
  const perms = o.permissions;
  const accountVerification =
    perms && typeof perms === "object" && !Array.isArray(perms)
      ? (perms as Record<string, unknown>).accountVerification !== false
      : true;
  const eventAdmission =
    perms && typeof perms === "object" && !Array.isArray(perms)
      ? Boolean((perms as Record<string, unknown>).eventAdmission)
      : false;
  return {
    userId: o.userId,
    primarySide,
    alternativeSide,
    disabledSides: { left, right },
    permissions: {
      accountVerification,
      eventAdmission,
      paymentAuthorization: false,
    },
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : new Date().toISOString(),
  };
}

function defaultFile(): string {
  return path.join(process.cwd(), "data", "celepalm-palm-roles.json");
}

let cached: CelePalmPalmRoleStore | null = null;

export function getCelePalmPalmRoleStore(): CelePalmPalmRoleStore {
  if (cached) return cached;
  const filePath = process.env.CELEPALM_PALM_ROLES_FILE || defaultFile();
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
        if (!next) throw new Error("Invalid palm role row.");
        return next;
      });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
  return cached;
}

export function createMemoryPalmRoleStore(seed: readonly unknown[] = []): CelePalmPalmRoleStore {
  let records = seed.flatMap((row) => {
    const clean = sanitize(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((r) => ({ ...r, permissions: { ...r.permissions } })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid palm role row.");
        return clean;
      });
    },
  };
}

export function getOrCreatePalmRole(
  store: CelePalmPalmRoleStore,
  userId: string
): CelePalmPalmRoleRecord {
  const existing = store.read().find((r) => r.userId === userId);
  if (existing) return existing;
  return {
    userId,
    primarySide: null,
    alternativeSide: null,
    disabledSides: { left: false, right: false },
    permissions: defaultPermissions(),
    updatedAt: new Date().toISOString(),
  };
}

export function upsertPalmRole(
  store: CelePalmPalmRoleStore,
  row: CelePalmPalmRoleRecord
): CelePalmPalmRoleRecord {
  const next = {
    ...row,
    permissions: { ...row.permissions, paymentAuthorization: false as const },
    updatedAt: new Date().toISOString(),
  };
  const others = store.read().filter((r) => r.userId !== row.userId);
  store.write([...others, next]);
  return next;
}