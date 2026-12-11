/**
 * CelePocket preference and autonomy contracts.
 * Pure checks only: no database, no model, and no provider call.
 * A preference cannot carry a voice id, a spending limit, or a connected-account token.
 * An autonomy attempt cannot be reported as completed.
 */

export const CELEPOCKET_PRIMARY_ROLES = [
  "assistant",
  "employee",
  "executive_assistant",
  "secretary",
  "planner",
  "scheduler",
  "reminder_manager",
  "task_manager",
  "researcher",
  "organizer",
  "companion",
  "agent",
] as const;

export type CelePocketPrimaryRole = (typeof CELEPOCKET_PRIMARY_ROLES)[number];

export const CELEPOCKET_AUTONOMY_MODES = ["suggest_only", "ask_before_action"] as const;

export type CelePocketAutonomyMode = (typeof CELEPOCKET_AUTONOMY_MODES)[number];

export const CELEPOCKET_DISPLAY_NAME_MAX = 40;
export const CELEPOCKET_COMMUNICATION_STYLE_MAX = 80;
export const CELEPOCKET_TOOL_NAME_MAX = 80;

export const CELEPOCKET_PREFERENCE_DEFAULTS = {
  displayName: "CelePocket",
  primaryRole: "assistant",
  communicationStyle: "",
  autonomy: "ask_before_action",
  memoryEnabled: true,
  notificationsEnabled: false,
} as const satisfies {
  displayName: string;
  primaryRole: CelePocketPrimaryRole;
  communicationStyle: string;
  autonomy: CelePocketAutonomyMode;
  memoryEnabled: boolean;
  notificationsEnabled: boolean;
};

export const CELEPOCKET_ROLE_LABELS: Record<CelePocketPrimaryRole, string> = {
  assistant: "Assistant",
  employee: "Employee",
  executive_assistant: "Executive assistant",
  secretary: "Secretary",
  planner: "Planner",
  scheduler: "Scheduler",
  reminder_manager: "Reminder manager",
  task_manager: "Task manager",
  researcher: "Researcher",
  organizer: "Organizer",
  companion: "Companion",
  agent: "Agent",
};

export const CELEPOCKET_AUTONOMY_LABELS: Record<CelePocketAutonomyMode, string> = {
  suggest_only: "Suggest only",
  ask_before_action: "Ask before action",
};

/** Keys a preference write must drop. None of these are columns. */
export const FORBIDDEN_PREFERENCE_KEYS = [
  "celeaiPreview",
  "voiceId",
  "voiceModel",
  "voicePreference",
  "voiceGender",
  "spendingLimit",
  "spendLimit",
  "connectedAccountToken",
  "accessToken",
  "refreshToken",
  "secretRef",
  "externalTool",
  "enableExternalTool",
  "eventId",
] as const;

export const EXTERNAL_TOOL_REFUSAL_REASON = "External tools stay unverified.";

export const PREFERENCE_PUT_DOES_NOT_ENABLE = {
  celeaiPreview: false,
  voiceModel: false,
  externalTool: false,
} as const;

export type PreferenceReplacement = {
  displayName: string;
  primaryRole: CelePocketPrimaryRole;
  communicationStyle: string;
  autonomy: CelePocketAutonomyMode;
  memoryEnabled: boolean;
  notificationsEnabled: boolean;
};

const ALLOWED_PREFERENCE_KEYS = [
  "displayName",
  "primaryRole",
  "communicationStyle",
  "autonomy",
  "memoryEnabled",
  "notificationsEnabled",
] as const;

function isRole(value: string): value is CelePocketPrimaryRole {
  return (CELEPOCKET_PRIMARY_ROLES as readonly string[]).includes(value);
}

function isAutonomy(value: string): value is CelePocketAutonomyMode {
  return (CELEPOCKET_AUTONOMY_MODES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Full replacement. Omitted allowed fields use the defaults.
 * Forbidden and unknown keys are ignored and cannot turn a capability on.
 */
export function parsePreferenceReplace(
  body: unknown
): { ok: true; value: PreferenceReplacement } | { ok: false; error: string } {
  if (!isRecord(body)) return { ok: false, error: "Preferences must be an object." };

  const raw: Record<string, unknown> = {};
  for (const key of ALLOWED_PREFERENCE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(body, key)) raw[key] = body[key];
  }

  let displayName: string = CELEPOCKET_PREFERENCE_DEFAULTS.displayName;
  if (Object.prototype.hasOwnProperty.call(raw, "displayName")) {
    if (typeof raw.displayName !== "string") {
      return { ok: false, error: "Display name must be 40 characters or fewer." };
    }
    displayName = raw.displayName.trim();
    if (displayName.length < 1 || displayName.length > CELEPOCKET_DISPLAY_NAME_MAX) {
      return { ok: false, error: "Display name must be 40 characters or fewer." };
    }
  }

  let primaryRole: CelePocketPrimaryRole = CELEPOCKET_PREFERENCE_DEFAULTS.primaryRole;
  if (Object.prototype.hasOwnProperty.call(raw, "primaryRole")) {
    if (typeof raw.primaryRole !== "string" || !isRole(raw.primaryRole)) {
      return { ok: false, error: "Primary role is not recognized." };
    }
    primaryRole = raw.primaryRole;
  }

  let communicationStyle: string = CELEPOCKET_PREFERENCE_DEFAULTS.communicationStyle;
  if (Object.prototype.hasOwnProperty.call(raw, "communicationStyle")) {
    if (typeof raw.communicationStyle !== "string") {
      return { ok: false, error: "Communication style must be 80 characters or fewer." };
    }
    communicationStyle = raw.communicationStyle.trim();
    if (communicationStyle.length > CELEPOCKET_COMMUNICATION_STYLE_MAX) {
      return { ok: false, error: "Communication style must be 80 characters or fewer." };
    }
  }

  let autonomy: CelePocketAutonomyMode = CELEPOCKET_PREFERENCE_DEFAULTS.autonomy;
  if (Object.prototype.hasOwnProperty.call(raw, "autonomy")) {
    if (typeof raw.autonomy !== "string" || !isAutonomy(raw.autonomy)) {
      return { ok: false, error: "Autonomy must be suggest_only or ask_before_action." };
    }
    autonomy = raw.autonomy;
  }

  let memoryEnabled: boolean = CELEPOCKET_PREFERENCE_DEFAULTS.memoryEnabled;
  if (Object.prototype.hasOwnProperty.call(raw, "memoryEnabled")) {
    if (typeof raw.memoryEnabled !== "boolean") {
      return { ok: false, error: "Memory enabled must be true or false." };
    }
    memoryEnabled = raw.memoryEnabled;
  }

  let notificationsEnabled: boolean = CELEPOCKET_PREFERENCE_DEFAULTS.notificationsEnabled;
  if (Object.prototype.hasOwnProperty.call(raw, "notificationsEnabled")) {
    if (typeof raw.notificationsEnabled !== "boolean") {
      return { ok: false, error: "Notifications enabled must be true or false." };
    }
    notificationsEnabled = raw.notificationsEnabled;
  }

  return {
    ok: true,
    value: {
      displayName,
      primaryRole,
      communicationStyle,
      autonomy,
      memoryEnabled,
      notificationsEnabled,
    },
  };
}

export function parseToolAttempt(
  body: unknown
): { ok: true; toolName: string } | { ok: false; error: string } {
  if (!isRecord(body) || typeof body.toolName !== "string") {
    return { ok: false, error: "Tool name must be a short string." };
  }
  const toolName = body.toolName.trim();
  if (toolName.length < 1 || toolName.length > CELEPOCKET_TOOL_NAME_MAX) {
    return { ok: false, error: "Tool name must be a short string." };
  }
  return { ok: true, toolName };
}

/**
 * Public autonomy payload. Status and executed are fixed.
 * Caller fields such as success, completed, or eventId are not copied.
 */
export function autonomyPublicBody(input: {
  toolName?: string;
  logged?: boolean;
  error?: string;
} = {}): {
  status: "refused";
  executed: false;
  reason: string;
  toolName?: string;
  logged?: boolean;
  error?: string;
} {
  return {
    status: "refused",
    executed: false,
    reason: EXTERNAL_TOOL_REFUSAL_REASON,
    ...(input.toolName ? { toolName: input.toolName } : {}),
    ...(typeof input.logged === "boolean" ? { logged: input.logged } : {}),
    ...(input.error ? { error: input.error } : {}),
  };
}
