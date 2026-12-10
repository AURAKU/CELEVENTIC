import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  autonomyPublicBody,
  CELEPOCKET_AUTONOMY_MODES,
  CELEPOCKET_PREFERENCE_DEFAULTS,
  CELEPOCKET_PRIMARY_ROLES,
  EXTERNAL_TOOL_REFUSAL_REASON,
  parsePreferenceReplace,
  parseToolAttempt,
  PREFERENCE_PUT_DOES_NOT_ENABLE,
  type CelePocketAutonomyMode,
  type CelePocketPrimaryRole,
  type PreferenceReplacement,
} from "@/lib/celepocket/autonomy-contract";

/**
 * Signed-in CelePocket preferences and the local refusal log.
 * Writes stay on this SQLite row. Nothing here calls a model or a provider,
 * and nothing here can mark an external tool completed.
 */

type PreferenceDb = PrismaClient;

export type CelePocketPreferenceView = PreferenceReplacement & {
  id: string | null;
  userId: string;
  stored: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type CelePocketRefusalView = {
  status: "refused";
  executed: false;
  reason: string;
  toolName: string | null;
  createdAt: string | null;
};

const PREVIEW_ENV = "NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW";

function asRole(value: string): CelePocketPrimaryRole {
  return (CELEPOCKET_PRIMARY_ROLES as readonly string[]).includes(value)
    ? (value as CelePocketPrimaryRole)
    : CELEPOCKET_PREFERENCE_DEFAULTS.primaryRole;
}

function asAutonomy(value: string): CelePocketAutonomyMode {
  return (CELEPOCKET_AUTONOMY_MODES as readonly string[]).includes(value)
    ? (value as CelePocketAutonomyMode)
    : CELEPOCKET_PREFERENCE_DEFAULTS.autonomy;
}

function viewFromRow(row: {
  id: string;
  userId: string;
  displayName: string;
  primaryRole: string;
  communicationStyle: string;
  autonomy: string;
  memoryEnabled: boolean;
  notificationsEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}): CelePocketPreferenceView {
  return {
    id: row.id,
    userId: row.userId,
    displayName: row.displayName,
    primaryRole: asRole(row.primaryRole),
    communicationStyle: row.communicationStyle,
    autonomy: asAutonomy(row.autonomy),
    memoryEnabled: row.memoryEnabled,
    notificationsEnabled: row.notificationsEnabled,
    stored: true,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function defaultView(userId: string): CelePocketPreferenceView {
  return {
    ...CELEPOCKET_PREFERENCE_DEFAULTS,
    id: null,
    userId,
    stored: false,
    createdAt: null,
    updatedAt: null,
  };
}

export async function readCelePocketPreferences(
  userId: string,
  db: PreferenceDb = prisma
): Promise<CelePocketPreferenceView> {
  const row = await db.celePocketPreference.findUnique({ where: { userId } });
  return row ? viewFromRow(row) : defaultView(userId);
}

export async function readCelePocketRefusalState(
  userId: string,
  db: PreferenceDb = prisma
): Promise<CelePocketRefusalView> {
  const latest = await db.celePocketAutonomyRefusal.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return {
    status: "refused",
    executed: false,
    reason: EXTERNAL_TOOL_REFUSAL_REASON,
    toolName: latest?.toolName ?? null,
    createdAt: latest?.createdAt.toISOString() ?? null,
  };
}

export async function replaceCelePocketPreferences(
  userId: string,
  body: unknown,
  db: PreferenceDb = prisma
): Promise<
  | {
      ok: true;
      data: CelePocketPreferenceView;
      enabledByThisRequest: typeof PREFERENCE_PUT_DOES_NOT_ENABLE;
    }
  | { ok: false; error: string }
> {
  const parsed = parsePreferenceReplace(body);
  if (!parsed.ok) return parsed;

  const previewBefore = process.env[PREVIEW_ENV];
  const row = await db.celePocketPreference.upsert({
    where: { userId },
    create: { userId, ...parsed.value },
    update: parsed.value,
  });
  if (process.env[PREVIEW_ENV] !== previewBefore) {
    if (previewBefore === undefined) delete process.env[PREVIEW_ENV];
    else process.env[PREVIEW_ENV] = previewBefore;
  }

  return {
    ok: true,
    data: viewFromRow(row),
    enabledByThisRequest: PREFERENCE_PUT_DOES_NOT_ENABLE,
  };
}

export async function refuseCelePocketExternalTool(
  userId: string,
  body: unknown,
  db: PreferenceDb = prisma
): Promise<
  | {
      ok: true;
      body: ReturnType<typeof autonomyPublicBody>;
      logId: string;
    }
  | {
      ok: false;
      error: string;
      body: ReturnType<typeof autonomyPublicBody>;
    }
> {
  const parsed = parseToolAttempt(body);
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.error,
      body: autonomyPublicBody({ logged: false, error: parsed.error }),
    };
  }

  const log = await db.celePocketAutonomyRefusal.create({
    data: {
      userId,
      toolName: parsed.toolName,
      outcome: "refused",
    },
  });

  return {
    ok: true,
    logId: log.id,
    body: autonomyPublicBody({ toolName: parsed.toolName, logged: true }),
  };
}
