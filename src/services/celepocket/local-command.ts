import { prisma } from "@/lib/prisma";
import { celePocketMemoryService } from "@/services/celepocket/memory.service";
import { celePocketTaskService, taskScheduleWindow } from "@/services/celepocket/task.service";

/**
 * Deterministic CelePocket command path.
 * Parses a short instruction locally, previews mutations until confirm === true,
 * then writes only through the existing task and memory services.
 * No remote model, no voice runtime, and no Google or Microsoft calendar call.
 */

export const LOCAL_COMMAND_MAX_INSTRUCTION = 500;

export const LOCAL_RUNTIME = {
  engine: "local-deterministic" as const,
  remoteModelRan: false as const,
  voiceModelRan: false as const,
  externalCalendarRan: false as const,
  providers: {
    GOOGLE: "DISCONNECTED" as const,
    MICROSOFT: "DISCONNECTED" as const,
  },
};

export type RefusalCategory =
  | "payment"
  | "message"
  | "biometric"
  | "external_runtime"
  | "unsupported";

export type LocalAction =
  | {
      kind: "create_task";
      title: string;
      dueAt: string | null;
      remindAt: string | null;
    }
  | { kind: "complete_task"; taskRef: string }
  | { kind: "save_memory"; content: string }
  | { kind: "list_due" }
  | { kind: "hardware_query"; query: "order" | "arrive" | "activate" | "accessories" | "find_tracking" }
  | { kind: "market_query"; query: "listings" | "workspace" }
  | {
      kind: "celepalm_guidance";
      topic: "setup" | "other_palm" | "replace" | "where_to_use" | "disable" | "fallback";
    };

export type InterpretedCommand =
  | { ok: true; action: LocalAction; mutates: boolean }
  | { ok: false; category: RefusalCategory; reason: string };

type Honesty = typeof LOCAL_RUNTIME;

export type GatedCommand = (
  | {
      outcome: "refused";
      category: RefusalCategory;
      reason: string;
      wrote: false;
    }
  | {
      outcome: "preview";
      action: LocalAction;
      summary: string;
      wrote: false;
    }
  | {
      outcome: "ready";
      action: LocalAction;
      wrote: false;
    }
) &
  Honesty;

export type LocalCommandResult = (
  | Exclude<GatedCommand, { outcome: "ready" }>
  | ({
      outcome: "completed";
      summary: string;
      wrote: boolean;
      action: LocalAction;
      task?: { id: string; title: string; status: string; dueAt: string | null; remindAt: string | null };
      localCalendarBlock?: { startsAt: string; endsAt: string } | null;
      memory?: { id: string; kind: "EXPLICIT"; source: "USER_ENTRY" };
      items?: Array<{
        id: string;
        title: string;
        status: string;
        dueAt: string | null;
        remindAt: string | null;
      }>;
    } & Honesty)
  | ({
      outcome: "blocked";
      reason: string;
      wrote: false;
      action?: LocalAction;
    } & Honesty)
);

const REASONS: Record<RefusalCategory, string> = {
  payment: "CelePocket cannot send payments from a local command.",
  message: "CelePocket cannot message other people from a local command.",
  biometric: "CelePocket cannot run biometric actions from a local command.",
  external_runtime:
    "Google and Microsoft stay disconnected. This command did not use an external calendar, a voice model, or a remote model.",
  unsupported:
    "This local command only creates a task, completes a task you own, saves a memory you typed, or lists what is due.",
};

const LIST_PATTERNS = [
  /^(?:please\s+)?what(?:'s| is)\s+due(?:\s+today)?(?:\s+tasks?)?$/i,
  /^(?:please\s+)?(?:list|show)(?:\s+me)?\s+(?:what(?:'s| is)\s+)?due(?:\s+tasks?)?$/i,
  /^(?:please\s+)?(?:list|show)(?:\s+me)?\s+what is due$/i,
  /^(?:please\s+)?due tasks$/i,
  /^(?:please\s+)?tell me what(?:'s| is)\s+due$/i,
  /^(?:please\s+)?list what is due$/i,
];

const CREATE_PATTERN = /^(?:please\s+)?(?:create|add|new)\s+task\s+(.+)$/i;
const REMIND_PATTERN = /^(?:please\s+)?remind me to\s+(.+)$/i;
const COMPLETE_PATTERNS = [
  /^(?:please\s+)?mark\s+task\s+(.+?)\s+done$/i,
  /^(?:please\s+)?(?:complete|finish)\s+task\s+(.+)$/i,
];
const MEMORY_PATTERNS = [
  /^(?:please\s+)?remember that\s+(.+)$/i,
  /^(?:please\s+)?save memory\s+(.+)$/i,
  /^(?:please\s+)?remember\s+(.+)$/i,
];

const PAYMENT_PATTERN =
  /^(?:please\s+)?(?:pay|transfer|charge|debit|withdraw)\b|^(?:please\s+)?send\s+(?:money|cash|\d|ghs|usd|a\s+payment)\b|\bmake a payment\b|\bcelepay\b/i;
const MESSAGE_PATTERN =
  /^(?:please\s+)?(?:message|text|sms|dm|email)\b|^(?:please\s+)?send\s+(?:a\s+)?(?:message|text|email|dm)\b|^(?:please\s+)?(?:tell|notify)\s+(?!me\b)\S+/i;
const BIOMETRIC_PATTERN =
  /^(?:please\s+)?(?:use|check)\s+my\s+(?:fingerprint|face|palm|biometric)\b|^(?:please\s+)?(?:scan|enroll|match|verify|unlock)\b.*\b(?:palm|fingerprint|face|biometric|celepalm|voiceprint)\b|\b(?:fingerprint|face\s*id|palm scan|biometric enroll)/i;
const EXTERNAL_PATTERN =
  /^(?:please\s+)?(?:sync|connect|link)\b.*\b(?:google|microsoft|outlook)\b|\b(?:google|microsoft|outlook)\s+calendar\b.*\b(?:synced|connected|updated)\b|\bvoice model\s+(?:ran|has run|already ran|spoke|replied)\b|^(?:please\s+)?(?:use|ask|call)\s+(?:gpt|openai|claude|the llm|a remote model|the voice model)\b|^(?:please\s+)?(?:speak|read aloud)\b/i;

const SECOND_ACT =
  /\b(?:and|then)\s+(?:please\s+)?(pay|transfer|charge|debit|withdraw|send\s+money|message|text|sms|dm|email|scan|enroll|sync|connect)\b/i;

export function isExplicitConfirm(value: unknown): value is true {
  return value === true;
}

function refuse(category: RefusalCategory, reason?: string): InterpretedCommand {
  return { ok: false, category, reason: reason ?? REASONS[category] };
}

function withRuntime<T extends object>(value: T): T & Honesty {
  return { ...value, ...LOCAL_RUNTIME };
}

function unwrap(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isValidDateOnly(token: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(token);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day, 9, 0, 0, 0));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/** Explicit calendar dates only. Date-only values are 09:00:00.000Z. */
export function parseExplicitWhen(token: string): string | null {
  if (isValidDateOnly(token)) {
    return new Date(`${token}T09:00:00.000Z`).toISOString();
  }
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(token)
  ) {
    return null;
  }
  const parsed = new Date(token);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function splitSchedule(
  body: string
): { title: string; dueAt: string | null; remindAt: string | null } | { error: string } {
  let rest = body.trim();
  let dueAt: string | null = null;
  let remindAt: string | null = null;
  const timeError = "Use an explicit due or remind time: YYYY-MM-DD or an ISO-8601 timestamp.";

  for (let pass = 0; pass < 2; pass += 1) {
    const remind = rest.match(/\s+remind\s+(\S+)\s*$/i);
    if (remind && remindAt === null) {
      const parsed = parseExplicitWhen(remind[1] ?? "");
      if (!parsed) return { error: timeError };
      remindAt = parsed;
      rest = rest.slice(0, remind.index).trim();
      continue;
    }
    const due = rest.match(/\s+due\s+(\S+)\s*$/i);
    if (due && dueAt === null) {
      const parsed = parseExplicitWhen(due[1] ?? "");
      if (!parsed) return { error: timeError };
      dueAt = parsed;
      rest = rest.slice(0, due.index).trim();
      continue;
    }
    break;
  }

  const title = unwrap(rest);
  if (!title) return { error: "A task title is required." };
  if (title.length > 200) return { error: "Task title is too long." };
  return { title, dueAt, remindAt };
}

function secondActCategory(text: string): RefusalCategory | null {
  const match = SECOND_ACT.exec(text);
  if (!match) return null;
  const verb = (match[1] ?? "").toLowerCase();
  if (/^(pay|transfer|charge|debit|withdraw|send\s+money)$/.test(verb)) return "payment";
  if (/^(message|text|sms|dm|email)$/.test(verb)) return "message";
  if (/^(scan|enroll)$/.test(verb)) return "biometric";
  if (/^(sync|connect)$/.test(verb)) return "external_runtime";
  return "unsupported";
}

function classifyUnallowed(text: string): InterpretedCommand {
  if (PAYMENT_PATTERN.test(text)) return refuse("payment");
  if (MESSAGE_PATTERN.test(text)) return refuse("message");
  if (BIOMETRIC_PATTERN.test(text)) return refuse("biometric");
  if (EXTERNAL_PATTERN.test(text)) return refuse("external_runtime");
  return refuse("unsupported");
}

const CELEPALM_GUIDANCE: Array<{
  pattern: RegExp;
  topic: "setup" | "other_palm" | "replace" | "where_to_use" | "disable" | "fallback";
}> = [
  { pattern: /^(?:please\s+)?(?:how do i )?set up celepalm\??$/i, topic: "setup" },
  { pattern: /^(?:please\s+)?(?:enroll|add) my other palm\??$/i, topic: "other_palm" },
  { pattern: /^(?:please\s+)?replace my celepalm\??$/i, topic: "replace" },
  { pattern: /^(?:please\s+)?where can i use celepalm\??$/i, topic: "where_to_use" },
  { pattern: /^(?:please\s+)?(?:how do i )?disable celepalm\??$/i, topic: "disable" },
  { pattern: /^(?:please\s+)?celepalm fallback\??$/i, topic: "fallback" },
];

const HARDWARE_QUERIES: Array<{
  pattern: RegExp;
  query: "order" | "arrive" | "activate" | "accessories" | "find_tracking";
}> = [
  { pattern: /^(?:please\s+)?where is my celeyou order\??$/i, query: "order" },
  { pattern: /^(?:please\s+)?when will my card arrive\??$/i, query: "arrive" },
  { pattern: /^(?:please\s+)?help me activate\??$/i, query: "activate" },
  { pattern: /^(?:please\s+)?show my accessories\??$/i, query: "accessories" },
  { pattern: /^(?:please\s+)?find my tracking card\??$/i, query: "find_tracking" },
];

export function interpretLocalCommand(instruction: string): InterpretedCommand {
  const text = instruction.trim();
  if (!text || text.length > LOCAL_COMMAND_MAX_INSTRUCTION) return refuse("unsupported");

  const palmGuide = CELEPALM_GUIDANCE.find((row) => row.pattern.test(text));
  if (palmGuide) {
    return {
      ok: true,
      mutates: false,
      action: { kind: "celepalm_guidance", topic: palmGuide.topic },
    };
  }

  const hardware = HARDWARE_QUERIES.find((row) => row.pattern.test(text));
  if (hardware) {
    return { ok: true, mutates: false, action: { kind: "hardware_query", query: hardware.query } };
  }

  if (/^(?:please\s+)?(?:show celemarket listings|what can i shop on celemarket)\??$/i.test(text)) {
    return { ok: true, mutates: false, action: { kind: "market_query", query: "listings" } };
  }
  if (/^(?:please\s+)?(?:show my business workspace|open my celemarket workspace)\??$/i.test(text)) {
    return { ok: true, mutates: false, action: { kind: "market_query", query: "workspace" } };
  }

  if (LIST_PATTERNS.some((pattern) => pattern.test(text))) {
    return { ok: true, mutates: false, action: { kind: "list_due" } };
  }

  const createMatch = CREATE_PATTERN.exec(text) ?? REMIND_PATTERN.exec(text);
  if (createMatch) {
    const extra = secondActCategory(text);
    if (extra) return refuse(extra);
    const scheduled = splitSchedule(createMatch[1] ?? "");
    if ("error" in scheduled) return refuse("unsupported", scheduled.error);
    return {
      ok: true,
      mutates: true,
      action: {
        kind: "create_task",
        title: scheduled.title,
        dueAt: scheduled.dueAt,
        remindAt: scheduled.remindAt,
      },
    };
  }

  for (const pattern of COMPLETE_PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    const extra = secondActCategory(text);
    if (extra) return refuse(extra);
    const taskRef = unwrap(match[1] ?? "");
    if (!taskRef || taskRef.length > 200) return refuse("unsupported");
    return { ok: true, mutates: true, action: { kind: "complete_task", taskRef } };
  }

  for (const pattern of MEMORY_PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    const content = (match[1] ?? "").trim();
    if (!content) return refuse("unsupported");
    return { ok: true, mutates: true, action: { kind: "save_memory", content } };
  }

  return classifyUnallowed(text);
}

export function previewSummary(action: LocalAction): string {
  switch (action.kind) {
    case "create_task": {
      const when = [
        action.dueAt ? `due ${action.dueAt}` : "",
        action.remindAt ? `remind ${action.remindAt}` : "",
      ]
        .filter(Boolean)
        .join(", ");
      return `Preview: create task "${action.title}"${when ? ` (${when})` : ""}. Nothing was written. Confirm to save it on your account.`;
    }
    case "complete_task":
      return `Preview: mark your task "${action.taskRef}" done. Nothing was written. Confirm to update a task you own.`;
    case "save_memory":
      return `Preview: save this exact memory: "${action.content}". Nothing was written. Confirm to store it.`;
    case "list_due":
      return "List open tasks that are due. This read does not write.";
    case "hardware_query":
      return "Read CeleYou hardware order or device status from this account. Nothing is uploaded to a remote model.";
    case "market_query":
      return "Read CeleMarket catalogue or Business Workspace facts from authorized records. Nothing is uploaded to a remote model.";
    case "celepalm_guidance":
      return "Read-only CelePalm guidance for your account. I cannot enroll, verify, or authorize payments from chat.";
  }
}

export function gateLocalCommand(instruction: string, confirm: unknown): GatedCommand {
  const interpreted = interpretLocalCommand(instruction);
  if (!interpreted.ok) {
    return withRuntime({
      outcome: "refused",
      category: interpreted.category,
      reason: interpreted.reason,
      wrote: false,
    });
  }
  if (interpreted.mutates && !isExplicitConfirm(confirm)) {
    return withRuntime({
      outcome: "preview",
      action: interpreted.action,
      summary: previewSummary(interpreted.action),
      wrote: false,
    });
  }
  return withRuntime({
    outcome: "ready",
    action: interpreted.action,
    wrote: false,
  });
}

function asTime(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Open work that is overdue, due today (UTC), or whose reminder time has arrived. */
export function isDueTask(
  task: { status: string; dueAt: string | Date | null; remindAt?: string | Date | null },
  now: Date
): boolean {
  if (task.status !== "OPEN" && task.status !== "IN_PROGRESS") return false;
  const end = new Date(now);
  end.setUTCHours(23, 59, 59, 999);
  const dueAt = asTime(task.dueAt);
  if (dueAt && dueAt.getTime() <= end.getTime()) return true;
  const remindAt = asTime(task.remindAt);
  if (remindAt && remindAt.getTime() <= now.getTime()) return true;
  return false;
}

export function selectDueTasks<
  T extends { status: string; dueAt: string | Date | null; remindAt?: string | Date | null },
>(tasks: readonly T[], now: Date): T[] {
  return tasks.filter((task) => isDueTask(task, now)).sort((left, right) => {
    const leftDue = asTime(left.dueAt)?.getTime() ?? Number.POSITIVE_INFINITY;
    const rightDue = asTime(right.dueAt)?.getTime() ?? Number.POSITIVE_INFINITY;
    return leftDue - rightDue;
  });
}

async function resolveOwnedTask(userId: string, ref: string) {
  const needle = ref.trim();
  const byId = await prisma.celePocketTask.findFirst({
    where: { id: needle, userId, deletedAt: null },
    select: { id: true, title: true, status: true },
  });
  if (byId) return { ok: true as const, task: byId };

  const open = await prisma.celePocketTask.findMany({
    where: { userId, deletedAt: null, status: { in: ["OPEN", "IN_PROGRESS"] } },
    select: { id: true, title: true, status: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const matches = open.filter((row) => row.title.toLowerCase() === needle.toLowerCase());
  if (matches.length === 1) return { ok: true as const, task: matches[0]! };
  if (matches.length > 1) return { ok: false as const, reason: "many" as const };
  return { ok: false as const, reason: "none" as const };
}

function blocked(reason: string, action?: LocalAction): LocalCommandResult {
  return withRuntime({ outcome: "blocked", reason, wrote: false, action });
}

export async function executeLocalCommand(input: {
  userId: string;
  instruction: string;
  confirm?: unknown;
  now?: Date;
}): Promise<LocalCommandResult> {
  const gated = gateLocalCommand(input.instruction, input.confirm);
  if (gated.outcome !== "ready") return gated;

  const action = gated.action;
  const now = input.now ?? new Date();
  try {
    if (action.kind === "create_task") {
      const row = await celePocketTaskService.create(input.userId, {
        title: action.title,
        dueAt: action.dueAt ? new Date(action.dueAt) : null,
        remindAt: action.remindAt ? new Date(action.remindAt) : null,
        timezone: "Africa/Accra",
      });
      const window = taskScheduleWindow(row.dueAt, row.remindAt);
      const localCalendarBlock = window
        ? { startsAt: window.startsAt.toISOString(), endsAt: window.endsAt.toISOString() }
        : null;
      const summary = localCalendarBlock
        ? `Saved task "${row.title}". A private local calendar block was written from ${localCalendarBlock.startsAt} to ${localCalendarBlock.endsAt}. Google and Microsoft were not contacted and stay disconnected.`
        : `Saved task "${row.title}". No calendar block was written because it has no due or reminder time. Google and Microsoft stay disconnected.`;
      return withRuntime({
        outcome: "completed",
        wrote: true,
        action,
        summary,
        localCalendarBlock,
        task: {
          id: row.id,
          title: row.title,
          status: row.status,
          dueAt: row.dueAt?.toISOString() ?? null,
          remindAt: row.remindAt?.toISOString() ?? null,
        },
      });
    }

    if (action.kind === "complete_task") {
      const resolved = await resolveOwnedTask(input.userId, action.taskRef);
      if (!resolved.ok && resolved.reason === "many") {
        return blocked(
          "More than one open task has that title. Complete it by id.",
          action
        );
      }
      if (!resolved.ok) {
        return blocked("No task you own matches that name.", action);
      }
      const row = await celePocketTaskService.update(input.userId, resolved.task.id, {
        status: "DONE",
      });
      return withRuntime({
        outcome: "completed",
        wrote: true,
        action,
        summary: `Marked "${row.title}" done. Only your task was updated.`,
        task: {
          id: row.id,
          title: row.title,
          status: row.status,
          dueAt: row.dueAt?.toISOString() ?? null,
          remindAt: row.remindAt?.toISOString() ?? null,
        },
      });
    }

    if (action.kind === "save_memory") {
      const row = await celePocketMemoryService.create(input.userId, {
        kind: "EXPLICIT",
        source: "USER_ENTRY",
        content: action.content,
        allowModelTrain: false,
        provenance: { channel: "local-command", explicit: true },
      });
      return withRuntime({
        outcome: "completed",
        wrote: true,
        action,
        summary: "Saved the memory you typed. It was not inferred and was not sent to a model.",
        memory: { id: row.id, kind: "EXPLICIT", source: "USER_ENTRY" },
      });
    }

    if (action.kind === "market_query") {
      const { pocketMarketAnswer } = await import("@/services/celemarket/workspace.service");
      const prompt =
        action.query === "listings" ? "Show CeleMarket listings" : "Show my Business Workspace";
      const summary =
        (await pocketMarketAnswer(input.userId, prompt)) ??
        "No CeleMarket record is available for that question.";
      return withRuntime({
        outcome: "completed",
        wrote: false,
        action,
        summary,
      });
    }

    if (action.kind === "celepalm_guidance") {
      const { celePalmPocketGuidance } = await import("@/services/celepalm/pocket-guidance.service");
      const summary = await celePalmPocketGuidance(input.userId, action.topic);
      return withRuntime({
        outcome: "completed",
        wrote: false,
        action,
        summary,
      });
    }

    if (action.kind === "hardware_query") {
      const { pocketHardwareAnswer } = await import("@/services/celeyou-hardware/commerce.service");
      const prompts = {
        order: "Where is my CeleYou order?",
        arrive: "When will my card arrive?",
        activate: "Help me activate",
        accessories: "Show my accessories",
        find_tracking: "Find my tracking card",
      } as const;
      const summary =
        (await pocketHardwareAnswer(input.userId, prompts[action.query])) ??
        "No CeleYou hardware record is available for that question.";
      return withRuntime({
        outcome: "completed",
        wrote: false,
        action,
        summary,
      });
    }

    const [open, inProgress] = await Promise.all([
      celePocketTaskService.list(input.userId, 1, 50, "OPEN"),
      celePocketTaskService.list(input.userId, 1, 50, "IN_PROGRESS"),
    ]);
    const items = selectDueTasks([...open.items, ...inProgress.items], now).map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      dueAt: item.dueAt,
      remindAt: item.remindAt,
    }));
    return withRuntime({
      outcome: "completed",
      wrote: false,
      action,
      summary: `${items.length} task${items.length === 1 ? "" : "s"} due. Nothing was written.`,
      items,
    });
  } catch (error) {
    return blocked(error instanceof Error ? error.message : "Command failed", action);
  }
}
